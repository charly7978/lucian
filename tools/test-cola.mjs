#!/usr/bin/env node
// Verifica las garantias de la cola: dedupe, reclamo atomico, reintentos
// acotados, muerte por agotamiento y liberacion de bloqueos vencidos.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";

const rutaTemporal = path.join(os.tmpdir(), `lucian-cola-${Date.now()}.sqlite`);

const db = await import("../src/db/index.mjs");
db.abrirBase(rutaTemporal);
const cola = await import("../src/queue/index.mjs");

let pruebas = 0;
let fallos = 0;

function prueba(nombre, fn) {
  pruebas++;
  try {
    fn();
    console.log(`  ok   ${nombre}`);
  } catch (error) {
    fallos++;
    console.log(`  FALLA ${nombre}: ${error.message}`);
  }
}

prueba("encola un trabajo y lo devuelve al reclamar", () => {
  const { creado } = cola.encolar({ tipo: "probar", carga: { a: 1 }, claveDedupe: "clave-1" });
  assert.equal(creado, true);
  const reclamados = cola.reclamar(10);
  assert.equal(reclamados.length, 1);
  assert.equal(reclamados[0].tipo, "probar");
  assert.deepEqual(reclamados[0].carga, { a: 1 });
});

prueba("no reclama dos veces el mismo trabajo", () => {
  const segundaVez = cola.reclamar(10);
  assert.equal(segundaVez.length, 0);
});

prueba("la misma clave de dedupe no se encola dos veces", () => {
  const { creado } = cola.encolar({ tipo: "probar", carga: { a: 2 }, claveDedupe: "clave-1" });
  assert.equal(creado, false);
});

prueba("un trabajo completado no vuelve a la cola", () => {
  const [trabajo] = cola.reclamar(10);
  // El de la primera prueba ya esta corriendo: lo completamos directamente.
  const pendientes = db.consultar("SELECT id FROM trabajos WHERE estado = 'corriendo'");
  for (const fila of pendientes) cola.completar(fila.id);
  assert.equal(cola.reclamar(10).length, 0);
  assert.equal(trabajo, undefined);
});

prueba("un fallo devuelve el trabajo a pendiente con espera creciente", () => {
  cola.encolar({ tipo: "falla", carga: {}, claveDedupe: "clave-2" });
  const [trabajo] = cola.reclamar(10);
  const resultado = cola.fallar(trabajo.id, new Error("error simulado"));
  assert.equal(resultado.estado, "pendiente");
  assert.equal(resultado.intentos, 1);
  assert.equal(resultado.esperaMs, 60000);
  // No debe estar disponible de inmediato: la espera lo frena.
  assert.equal(cola.reclamar(10).length, 0);
});

prueba("la espera crece exponencialmente y tiene techo", () => {
  assert.equal(cola.calcularEspera(1), 60000);
  assert.equal(cola.calcularEspera(2), 120000);
  assert.equal(cola.calcularEspera(3), 240000);
  assert.equal(cola.calcularEspera(50), 6 * 60 * 60 * 1000);
});

prueba("tras agotar los intentos el trabajo queda muerto y visible", () => {
  cola.encolar({ tipo: "muere", carga: {}, claveDedupe: "clave-3", maxIntentos: 2 });

  // Primer intento falla: vuelve a pendiente con espera.
  let [trabajo] = cola.reclamar(10);
  assert.ok(trabajo, "deberia reclamar el primer intento");
  cola.fallar(trabajo.id, new Error("falla transitoria"));

  // Se fuerza que la espera termine para poder reclamarlo otra vez.
  db.ejecutar("UPDATE trabajos SET ejecutar_despues = ? WHERE id = ?", new Date().toISOString(), trabajo.id);

  // Segundo intento falla: se agotan los dos intentos permitidos.
  [trabajo] = cola.reclamar(10);
  const resultado = cola.fallar(trabajo.id, new Error("falla definitiva"));
  assert.equal(resultado.estado, "muerto");
  assert.equal(resultado.intentos, 2);

  const muertos = cola.listarMuertos();
  assert.equal(muertos.length, 1);
  assert.match(muertos[0].ultimo_error, /falla definitiva/);
});

prueba("un trabajo muerto no se reintenta jamas", () => {
  db.ejecutar("UPDATE trabajos SET ejecutar_despues = ? WHERE estado = 'muerto'", new Date().toISOString());
  assert.equal(cola.reclamar(10).length, 0);
});

prueba("liberarVencidos devuelve a la cola un trabajo bloqueado por proceso muerto", () => {
  cola.encolar({ tipo: "colgado", carga: {}, claveDedupe: "clave-4" });
  const [trabajo] = cola.reclamar(10);
  assert.ok(trabajo);
  // Simulamos que el bloqueo ya vencio.
  db.ejecutar(
    "UPDATE trabajos SET bloqueado_hasta = ? WHERE id = ?",
    new Date(Date.now() - 1000).toISOString(),
    trabajo.id
  );
  const liberados = cola.liberarVencidos();
  assert.equal(liberados, 1);
  const reclamados = cola.reclamar(10);
  assert.equal(reclamados.length, 1);
  assert.equal(reclamados[0].id, trabajo.id);
});

prueba("el resumen de la cola cuenta por estado", () => {
  const resumen = cola.resumenCola();
  assert.equal(resumen.muerto, 1);
  assert.equal(resumen.corriendo, 1);
  assert.ok(resumen.hecho >= 1);
});

prueba("el limite de reclamo se respeta", () => {
  for (let i = 0; i < 15; i++) {
    cola.encolar({ tipo: "lote", carga: { i }, claveDedupe: `lote-${i}` });
  }
  const reclamados = cola.reclamar(5);
  assert.equal(reclamados.length, 5);
});

db.cerrarBase();
fs.rmSync(rutaTemporal, { force: true });
fs.rmSync(`${rutaTemporal}-wal`, { force: true });
fs.rmSync(`${rutaTemporal}-shm`, { force: true });

console.log(`\n${pruebas - fallos}/${pruebas} pruebas pasaron`);
process.exit(fallos === 0 ? 0 : 1);

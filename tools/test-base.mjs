#!/usr/bin/env node
// Verifica que la base se cree, migre y siembre los paises sin errores.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";

const rutaTemporal = path.join(os.tmpdir(), `lucian-test-${Date.now()}.sqlite`);
process.env.LUCIAN_DB = rutaTemporal;

const { abrirBase, cerrarBase, consultar, consultarUno, ejecutar, transaccion, guardarConfig, leerConfig } =
  await import("../src/db/index.mjs");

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

abrirBase(rutaTemporal);

prueba("crea las 18 tablas del esquema", () => {
  const tablas = consultar("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
  const nombres = tablas.map((t) => t.name);
  for (const esperada of [
    "bandeja",
    "campanas",
    "conversaciones",
    "dominios_envio",
    "envios_por_dia",
    "eventos",
    "kv",
    "mensajes",
    "paises",
    "precios",
    "productos",
    "prospectos",
    "supresiones",
    "trabajos",
  ]) {
    assert.ok(nombres.includes(esperada), `falta la tabla ${esperada}`);
  }
});

prueba("siembra 20 paises", () => {
  const total = consultarUno("SELECT COUNT(*) AS n FROM paises");
  assert.equal(total.n, 20);
});

prueba("Argentina queda activa y Alemania inactiva", () => {
  assert.equal(consultarUno("SELECT estado FROM paises WHERE codigo = 'AR'").estado, "activo");
  assert.equal(consultarUno("SELECT estado FROM paises WHERE codigo = 'DE'").estado, "inactivo");
});

prueba("la migracion es idempotente", () => {
  cerrarBase();
  abrirBase(rutaTemporal);
  const total = consultarUno("SELECT COUNT(*) AS n FROM paises");
  assert.equal(total.n, 20);
});

prueba("no permite dos prospectos con el mismo email", () => {
  const insertar = () =>
    ejecutar(
      "INSERT INTO prospectos (id, email, empresa, creado_en, actualizado_en) VALUES (?, ?, ?, ?, ?)",
      `pro_${Math.random().toString(16).slice(2, 14)}`,
      "repetido@ejemplo.com",
      "Ejemplo",
      new Date().toISOString(),
      new Date().toISOString()
    );
  insertar();
  assert.throws(insertar, /UNIQUE/);
});

prueba("borrar un producto arrastra sus precios y no deja huerfanos", () => {
  const ahora = new Date().toISOString();
  ejecutar(
    "INSERT INTO productos (id, nombre, creado_en, actualizado_en) VALUES (?, ?, ?, ?)",
    "prd_test",
    "Prueba",
    ahora,
    ahora
  );
  ejecutar(
    "INSERT INTO precios (id, producto_id, mercado, moneda, vigente_desde) VALUES (?, ?, ?, ?, ?)",
    "prc_test",
    "prd_test",
    "UY",
    "USD",
    ahora
  );
  ejecutar("DELETE FROM productos WHERE id = 'prd_test'");
  assert.equal(consultarUno("SELECT COUNT(*) AS n FROM precios WHERE producto_id = 'prd_test'").n, 0);
});

prueba("rechaza un precio que apunta a un producto inexistente", () => {
  const ahora = new Date().toISOString();
  assert.throws(
    () =>
      ejecutar(
        "INSERT INTO precios (id, producto_id, mercado, moneda, vigente_desde) VALUES (?, ?, ?, ?, ?)",
        "prc_huerfano",
        "prd_inexistente",
        "UY",
        "USD",
        ahora
      ),
    /FOREIGN KEY/
  );
});

prueba("la transaccion revierte ante error", () => {
  const antes = consultarUno("SELECT COUNT(*) AS n FROM productos").n;
  assert.throws(() => {
    transaccion(() => {
      ejecutar(
        "INSERT INTO productos (id, nombre, creado_en, actualizado_en) VALUES (?, ?, ?, ?)",
        "prd_rollback",
        "Rollback",
        new Date().toISOString(),
        new Date().toISOString()
      );
      throw new Error("falla deliberada");
    });
  });
  const despues = consultarUno("SELECT COUNT(*) AS n FROM productos").n;
  assert.equal(despues, antes);
});

prueba("guarda y lee configuracion como JSON", () => {
  guardarConfig("prueba", { a: 1, b: [2, 3] });
  assert.deepEqual(leerConfig("prueba"), { a: 1, b: [2, 3] });
  assert.equal(leerConfig("no-existe", "defecto"), "defecto");
});

cerrarBase();
fs.rmSync(rutaTemporal, { force: true });
fs.rmSync(`${rutaTemporal}-wal`, { force: true });
fs.rmSync(`${rutaTemporal}-shm`, { force: true });

console.log(`\n${pruebas - fallos}/${pruebas} pruebas pasaron`);
process.exit(fallos === 0 ? 0 : 1);

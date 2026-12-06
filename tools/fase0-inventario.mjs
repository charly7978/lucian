#!/usr/bin/env node
// Inventario del estado real: qué hay en data/, cuánto sirve y cuánto es basura.
import fs from "node:fs";
import path from "node:path";

const DATA = path.join(process.cwd(), "data");

function leerJson(nombre, porDefecto) {
  const ruta = path.join(DATA, nombre);
  if (!fs.existsSync(ruta)) return porDefecto;
  try {
    return JSON.parse(fs.readFileSync(ruta, "utf8"));
  } catch (error) {
    console.error(`ERROR leyendo ${nombre}: ${error.message}`);
    return porDefecto;
  }
}

function contarPor(lista, campo) {
  const conteo = {};
  for (const elemento of lista) {
    const clave = elemento?.[campo] ?? "sin-dato";
    conteo[clave] = (conteo[clave] || 0) + 1;
  }
  return Object.entries(conteo).sort((a, b) => b[1] - a[1]);
}

function imprimirTitulo(texto) {
  console.log("\n" + "=".repeat(60));
  console.log(texto);
  console.log("=".repeat(60));
}

function imprimirConteo(titulo, pares) {
  console.log(`\n${titulo}`);
  for (const [clave, valor] of pares) console.log(`  ${String(valor).padStart(5)}  ${clave}`);
}

// --- Archivos ---
imprimirTitulo("ARCHIVOS EN data/");
for (const nombre of fs.readdirSync(DATA)) {
  const completo = path.join(DATA, nombre);
  const stats = fs.statSync(completo);
  if (!stats.isFile()) continue;
  const megas = (stats.size / 1024 / 1024).toFixed(2);
  console.log(`  ${megas.padStart(7)} MB  ${nombre}`);
}

// --- Productos ---
const productos = leerJson("products.json", []);
imprimirTitulo(`CATALOGO: ${productos.length} productos`);
for (const producto of productos) {
  const precio = producto.price ?? producto.precio ?? "?";
  const moneda = producto.currency ?? "ARS";
  console.log(`  ${(producto.name || producto.title || "sin-nombre").slice(0, 52).padEnd(52)} ${String(precio).padStart(9)} ${moneda}`);
}

// --- Misiones ---
const misiones = leerJson("missions.json", []);
imprimirTitulo(`MISIONES: ${misiones.length}`);
imprimirConteo("Por estado:", contarPor(misiones, "status"));
imprimirConteo("Por mercado:", contarPor(misiones, "market"));

// --- Bandeja de salida ---
const outbox = leerJson("outbox.json", []);
imprimirTitulo(`OUTBOX: ${outbox.length}`);
imprimirConteo("Por estado:", contarPor(outbox, "status"));

const erroresPorMotivo = {};
for (const item of outbox) {
  if (item.status !== "error") continue;
  const motivo = (item.error || "sin-motivo").slice(0, 70);
  erroresPorMotivo[motivo] = (erroresPorMotivo[motivo] || 0) + 1;
}
imprimirConteo("Errores por motivo:", Object.entries(erroresPorMotivo).sort((a, b) => b[1] - a[1]));

const agrupadoPorDestino = {};
for (const item of outbox) {
  const clave = item.email || "sin-email";
  agrupadoPorDestino[clave] = (agrupadoPorDestino[clave] || 0) + 1;
}
const duplicados = Object.entries(agrupadoPorDestino).sort((a, b) => b[1] - a[1]).slice(0, 10);
imprimirConteo("Destinatarios con mas reintentos:", duplicados);

// --- Conversaciones ---
const threads = leerJson("threads.json", []);
imprimirTitulo(`CONVERSACIONES: ${threads.length}`);
imprimirConteo("Por etapa:", contarPor(threads, "stage"));

let enviados = 0;
let recibidos = 0;
let rebotados = 0;
const remitentesReales = new Set();
const REMITENTE_PROPIO = new Set(["charlyameghino@gmail.com"]);

function esPropio(email) {
  const limpio = String(email || "").trim().toLowerCase();
  return REMITENTE_PROPIO.has(limpio);
}

for (const thread of threads) {
  for (const mensaje of thread.messages || []) {
    if (mensaje.status === "rebotado" || mensaje.direction === "bounce") rebotados++;
    else if (mensaje.direction === "in") {
      if (esPropio(mensaje.from)) continue;
      recibidos++;
      remitentesReales.add(mensaje.from || thread.contact?.email || "?");
    } else if (mensaje.direction === "out") enviados++;
  }
}
console.log(`\nMensajes enviados: ${enviados}`);
console.log(`Mensajes recibidos (sin contar los propios): ${recibidos}`);
console.log(`Rebotes: ${rebotados}`);
console.log(`Remitentes externos unicos: ${remitentesReales.size}`);
for (const remitente of remitentesReales) console.log(`  - ${remitente}`);

// --- Supresiones ---
const supresiones = leerJson("suppressions.json", []);
console.log(`\nSupresiones (bajas y rebotes): ${supresiones.length}`);

// --- Aprendizajes ---
const aprendizajes = leerJson("learnings.json", []);
console.log(`Aprendizajes registrados: ${aprendizajes.length}`);

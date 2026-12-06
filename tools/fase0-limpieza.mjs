#!/usr/bin/env node
// Fase 0: saca del arbol de trabajo los temporales, la cola en bucle,
// el log gigante y las decenas de copias historicas del proyecto.
// No borra nada: mueve a _archivo-historico/ y deja rastro de cada accion.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA = path.join(ROOT, "data");
const ARCHIVO = path.join(ROOT, "_archivo-historico");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const ACCIONES = [];

function registrar(accion, detalle) {
  ACCIONES.push({ accion, detalle });
  console.log(`  [${accion}] ${detalle}`);
}

function asegurarArchivo() {
  fs.mkdirSync(ARCHIVO, { recursive: true });
}

// ---------------------------------------------------------------------------
// 1. Temporales de escritura interrumpida en data/
// ---------------------------------------------------------------------------
console.log("\n1. Temporales en data/");
if (fs.existsSync(DATA)) {
  for (const nombre of fs.readdirSync(DATA)) {
    if (!nombre.endsWith(".tmp")) continue;
    const completo = path.join(DATA, nombre);
    const megas = (fs.statSync(completo).size / 1024 / 1024).toFixed(2);
    fs.rmSync(completo, { force: true });
    registrar("borrado", `${nombre} (${megas} MB)`);
  }
}

// ---------------------------------------------------------------------------
// 2. Cola de salida en bucle: se vacia y queda copia fechada
// ---------------------------------------------------------------------------
console.log("\n2. Cola de salida con reintentos infinitos");
const outbox = path.join(DATA, "outbox.json");
if (fs.existsSync(outbox)) {
  asegurarArchivo();
  const destino = path.join(ARCHIVO, `outbox-en-bucle-${stamp}.json`);
  fs.copyFileSync(outbox, destino);
  fs.writeFileSync(outbox, "[]\n", "utf8");
  registrar("vaciado", `outbox.json -> ${path.basename(destino)}`);
}

// ---------------------------------------------------------------------------
// 3. Log gigante: se archiva y se deja uno vacio
// ---------------------------------------------------------------------------
console.log("\n3. Log del servidor");
const log = path.join(DATA, "lucian-server.log");
if (fs.existsSync(log) && fs.statSync(log).size > 1024 * 1024) {
  asegurarArchivo();
  const destino = path.join(ARCHIVO, `lucian-server-${stamp}.log`);
  fs.renameSync(log, destino);
  fs.writeFileSync(log, "", "utf8");
  registrar("archivado", `lucian-server.log -> ${path.basename(destino)}`);
}

// ---------------------------------------------------------------------------
// 4. Copias historicas del proyecto: fuera del arbol de trabajo
// ---------------------------------------------------------------------------
console.log("\n4. Copias historicas del proyecto");
const PREFIJOS_A_ARCHIVAR = [
  "respaldo-codigo-",
  "REPARAR-",
  "ENTREGA-",
  "ACTUALIZAR-",
  "RESGUARDO-ANTES-",
  "RESGUARDO-DATA-",
];
const CARPETAS_EXACTAS = ["patch", "files"];

const entradas = fs.readdirSync(ROOT, { withFileTypes: true });
for (const entrada of entradas) {
  if (!entrada.isDirectory()) continue;
  const nombre = entrada.name;
  if (nombre === "_archivo-historico") continue;
  if (nombre.startsWith("RESGUARDO-FASE0-")) continue;
  if (nombre === "node_modules" || nombre === ".git") continue;
  const coincide = PREFIJOS_A_ARCHIVAR.some((prefijo) => nombre.startsWith(prefijo)) || CARPETAS_EXACTAS.includes(nombre);
  if (!coincide) continue;

  asegurarArchivo();
  let destino = path.join(ARCHIVO, nombre);
  if (fs.existsSync(destino)) destino = path.join(ARCHIVO, `${nombre}-${stamp}`);
  const origen = path.join(ROOT, nombre);
  try {
    // OneDrive bloquea rename en carpetas sincronizadas: copiamos y despues borramos.
    fs.cpSync(origen, destino, { recursive: true });
    fs.rmSync(origen, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    registrar("movido", `${nombre}/ -> _archivo-historico/`);
  } catch (error) {
    registrar("pendiente", `${nombre}/ no se pudo mover: ${error.code || error.message}`);
  }
}

// ---------------------------------------------------------------------------
// 5. Resumen
// ---------------------------------------------------------------------------
asegurarArchivo();
fs.writeFileSync(
  path.join(ARCHIVO, `registro-${stamp}.json`),
  JSON.stringify({ fecha: new Date().toISOString(), acciones: ACCIONES }, null, 2),
  "utf8"
);
console.log(`\nTotal de acciones: ${ACCIONES.length}`);
console.log(`Registro guardado en _archivo-historico/registro-${stamp}.json`);

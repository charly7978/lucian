#!/usr/bin/env node
// Respaldo verificable de data/ antes de cualquier cambio destructivo.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ORIGEN = path.join(ROOT, "data");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const DESTINO = path.join(ROOT, `RESGUARDO-FASE0-${stamp}`);

function contar(archivos) {
  let bytes = 0;
  for (const archivo of archivos) {
    bytes += fs.statSync(archivo).size;
  }
  return { cantidad: archivos.length, megabytes: (bytes / 1024 / 1024).toFixed(1) };
}

function listar(dir) {
  const salida = [];
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const completo = path.join(dir, entrada.name);
    if (entrada.isDirectory()) salida.push(...listar(completo));
    else salida.push(completo);
  }
  return salida;
}

if (!fs.existsSync(ORIGEN)) {
  console.error("No existe data/. Nada que respaldar.");
  process.exit(1);
}

const antes = listar(ORIGEN);
fs.mkdirSync(DESTINO, { recursive: true });
fs.cpSync(ORIGEN, path.join(DESTINO, "data"), { recursive: true });
const despues = listar(path.join(DESTINO, "data"));

const origenInfo = contar(antes);
const destinoInfo = contar(despues);

if (origenInfo.cantidad !== destinoInfo.cantidad) {
  console.error(`Respaldo incompleto: origen ${origenInfo.cantidad} archivos, copia ${destinoInfo.cantidad}.`);
  process.exit(1);
}

console.log(`Respaldo creado: ${path.basename(DESTINO)}`);
console.log(`Archivos: ${destinoInfo.cantidad} (${destinoInfo.megabytes} MB)`);

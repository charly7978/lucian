// Identificadores legibles y unicos. Formato: pre_<12 hex>. Sin dependencias.
import { randomUUID } from "node:crypto";

const PREFIJOS = {
  producto: "prd",
  prospecto: "pro",
  campana: "cmp",
  mensaje: "msg",
  conversacion: "cnv",
  bandeja: "inb",
  supresion: "sup",
  trabajo: "job",
  evento: "evt",
  dominio: "dmn",
  precio: "prc",
};

export function nuevoId(tipo) {
  const prefijo = PREFIJOS[tipo] ?? "id";
  const hex = randomUUID().replace(/-/g, "").slice(0, 12);
  return `${prefijo}_${hex}`;
}

export function ahora() {
  return new Date().toISOString();
}

export function hoy() {
  return new Date().toISOString().slice(0, 10);
}

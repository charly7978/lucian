// Conexion unica a SQLite. Migra de forma idempotente y siembra lo minimo.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { DDL, PAISES_INICIALES, VERSION_ESQUEMA } from "./schema.mjs";
import { ahora } from "../core/ids.mjs";

const RUTA_POR_DEFECTO = path.join(process.cwd(), "data", "lucian.sqlite");

let instancia = null;

function sembrarPaises(db) {
  const insertar = db.prepare(`
    INSERT INTO paises (codigo, nombre, idioma, moneda, zona, estado, notas)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(codigo) DO UPDATE SET
      nombre = excluded.nombre,
      idioma = excluded.idioma,
      moneda = excluded.moneda,
      zona = excluded.zona,
      notas = excluded.notas
  `);
  for (const pais of PAISES_INICIALES) {
    insertar.run(pais.codigo, pais.nombre, pais.idioma, pais.moneda, pais.zona, pais.estado, pais.notas);
  }
}

function migrar(db) {
  db.exec(DDL);
  const versionActual = Number(obtenerValor(db, "version_esquema") ?? 0);
  if (versionActual < VERSION_ESQUEMA) {
    escribirValor(db, "version_esquema", String(VERSION_ESQUEMA));
  }
  sembrarPaises(db);
  if (!obtenerValor(db, "instalado_en")) {
    escribirValor(db, "instalado_en", ahora());
  }
}

function obtenerValor(db, clave) {
  const fila = db.prepare("SELECT valor FROM kv WHERE clave = ?").get(clave);
  return fila ? fila.valor : null;
}

function escribirValor(db, clave, valor) {
  db.prepare(`
    INSERT INTO kv (clave, valor, actualizado_en) VALUES (?, ?, ?)
    ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor, actualizado_en = excluded.actualizado_en
  `).run(clave, valor, ahora());
}

export function abrirBase(ruta = RUTA_POR_DEFECTO) {
  if (instancia) return instancia;
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  const db = new DatabaseSync(ruta);
  migrar(db);
  instancia = db;
  return db;
}

export function cerrarBase() {
  if (!instancia) return;
  instancia.close();
  instancia = null;
}

export function base() {
  if (!instancia) return abrirBase();
  return instancia;
}

// --- Helpers de consulta -----------------------------------------------------

export function consultar(sql, ...parametros) {
  return base().prepare(sql).all(...parametros);
}

export function consultarUno(sql, ...parametros) {
  return base().prepare(sql).get(...parametros) ?? null;
}

export function ejecutar(sql, ...parametros) {
  return base().prepare(sql).run(...parametros);
}

export function transaccion(fn) {
  const db = base();
  db.exec("BEGIN IMMEDIATE");
  try {
    const resultado = fn(db);
    db.exec("COMMIT");
    return resultado;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function leerConfig(clave, porDefecto = null) {
  const fila = consultarUno("SELECT valor FROM kv WHERE clave = ?", clave);
  if (!fila) return porDefecto;
  try {
    return JSON.parse(fila.valor);
  } catch {
    return fila.valor;
  }
}

export function guardarConfig(clave, valor) {
  escribirValor(base(), clave, JSON.stringify(valor));
}

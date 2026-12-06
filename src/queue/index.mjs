// Cola durable sobre SQLite.
// Reglas que no se negocian:
//  - una misma clave de dedupe no puede encolarse dos veces;
//  - un trabajo reclamado queda bloqueado por un tiempo, no para siempre;
//  - los reintentos son acotados y espaciados, nunca infinitos;
//  - un trabajo muerto queda visible, no desaparece.
import { consultar, consultarUno, ejecutar as ejecutarSql, transaccion } from "../db/index.mjs";
import { ahora, nuevoId } from "../core/ids.mjs";

export const ESTADOS = {
  PENDIENTE: "pendiente",
  CORRIENDO: "corriendo",
  HECHO: "hecho",
  FALLIDO: "fallido",
  MUERTO: "muerto",
};

const BLOQUEO_MS = 5 * 60 * 1000; // si el proceso muere, en 5 minutos el trabajo vuelve a la cola
const ESPERA_BASE_MS = 60 * 1000;
const ESPERA_MAXIMA_MS = 6 * 60 * 60 * 1000;

export function calcularEspera(intentos) {
  const factor = Math.pow(2, Math.max(0, intentos - 1));
  return Math.min(ESPERA_BASE_MS * factor, ESPERA_MAXIMA_MS);
}

/**
 * Encola un trabajo. Si la clave de dedupe ya existe, no hace nada.
 * Devuelve { creado: boolean, id }.
 */
export function encolar({ tipo, carga = {}, claveDedupe, ejecutarDespues = null, maxIntentos = 5 }) {
  const id = nuevoId("trabajo");
  const momento = ahora();
  const cuando = ejecutarDespues ?? momento;

  const resultado = transaccion((db) =>
    db
      .prepare(
        `INSERT INTO trabajos (id, tipo, carga, clave_dedupe, estado, intentos, max_intentos, ejecutar_despues, creado_en, actualizado_en)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
         ON CONFLICT(clave_dedupe) DO NOTHING`
      )
      .run(id, tipo, JSON.stringify(carga), claveDedupe, ESTADOS.PENDIENTE, maxIntentos, cuando, momento, momento)
  );

  const creado = (resultado.changes ?? 0) > 0;
  if (!creado) {
    const existente = consultarUno("SELECT id FROM trabajos WHERE clave_dedupe = ?", claveDedupe);
    return { creado: false, id: existente?.id ?? null };
  }
  return { creado: true, id };
}

/**
 * Reclama hasta `limite` trabajos listos y los marca como corriendo.
 * Atomico: dos procesos no pueden reclamar el mismo trabajo.
 */
export function reclamar(limite = 10) {
  const momento = ahora();
  const limiteBloqueo = new Date(Date.now() + BLOQUEO_MS).toISOString();

  return transaccion((db) => {
    const listos = db
      .prepare(
        `SELECT id, tipo, carga, intentos, max_intentos
           FROM trabajos
          WHERE estado = ? AND ejecutar_despues <= ?
          ORDER BY ejecutar_despues ASC
          LIMIT ?`
      )
      .all(ESTADOS.PENDIENTE, momento, limite);

    if (listos.length === 0) return [];

    const marcar = db.prepare(
      "UPDATE trabajos SET estado = ?, bloqueado_hasta = ?, actualizado_en = ? WHERE id = ? AND estado = ?"
    );
    const reclamados = [];
    for (const trabajo of listos) {
      const cambios = marcar.run(ESTADOS.CORRIENDO, limiteBloqueo, momento, trabajo.id, ESTADOS.PENDIENTE).changes ?? 0;
      if (cambios > 0) {
        reclamados.push({
          id: trabajo.id,
          tipo: trabajo.tipo,
          carga: parsearCarga(trabajo.carga),
          intentos: trabajo.intentos,
          maxIntentos: trabajo.max_intentos,
        });
      }
    }
    return reclamados;
  });
}

function parsearCarga(carga) {
  try {
    return JSON.parse(carga);
  } catch {
    return {};
  }
}

export function completar(id) {
  const momento = ahora();
  consultar0(
    "UPDATE trabajos SET estado = ?, bloqueado_hasta = NULL, actualizado_en = ? WHERE id = ?",
    ESTADOS.HECHO,
    momento,
    id
  );
}

/**
 * Registra el fallo. Si se agotaron los intentos queda muerto; si no,
 * vuelve a pendiente con espera creciente.
 */
export function fallar(id, error) {
  const trabajo = consultarUno("SELECT intentos, max_intentos FROM trabajos WHERE id = ?", id);
  if (!trabajo) return { estado: null };

  const intentos = trabajo.intentos + 1;
  const momento = ahora();
  const mensaje = String(error?.message ?? error ?? "").slice(0, 500);

  if (intentos >= trabajo.max_intentos) {
    consultar0(
      "UPDATE trabajos SET estado = ?, intentos = ?, bloqueado_hasta = NULL, ultimo_error = ?, actualizado_en = ? WHERE id = ?",
      ESTADOS.MUERTO,
      intentos,
      mensaje,
      momento,
      id
    );
    return { estado: ESTADOS.MUERTO, intentos };
  }

  const espera = calcularEspera(intentos);
  const volver = new Date(Date.now() + espera).toISOString();
  consultar0(
    "UPDATE trabajos SET estado = ?, intentos = ?, ejecutar_despues = ?, bloqueado_hasta = NULL, ultimo_error = ?, actualizado_en = ? WHERE id = ?",
    ESTADOS.PENDIENTE,
    intentos,
    volver,
    mensaje,
    momento,
    id
  );
  return { estado: ESTADOS.PENDIENTE, intentos, esperaMs: espera };
}

/**
 * Devuelve a la cola los trabajos que quedaron bloqueados por un proceso
 * que murio. Sin esto, un corte de luz deja trabajo colgado para siempre.
 */
export function liberarVencidos() {
  const momento = ahora();
  const resultado = consultar0(
    "UPDATE trabajos SET estado = ?, bloqueado_hasta = NULL, actualizado_en = ? WHERE estado = ? AND bloqueado_hasta IS NOT NULL AND bloqueado_hasta <= ?",
    ESTADOS.PENDIENTE,
    momento,
    ESTADOS.CORRIENDO,
    momento
  );
  return resultado.changes ?? 0;
}

export function resumenCola() {
  const filas = consultar("SELECT estado, COUNT(*) AS n FROM trabajos GROUP BY estado");
  const resumen = {
    pendiente: 0,
    corriendo: 0,
    hecho: 0,
    fallido: 0,
    muerto: 0,
  };
  for (const fila of filas) resumen[fila.estado] = fila.n;
  return resumen;
}

export function listarMuertos(limite = 50) {
  return consultar(
    "SELECT id, tipo, intentos, max_intentos, ultimo_error, actualizado_en FROM trabajos WHERE estado = ? ORDER BY actualizado_en DESC LIMIT ?",
    ESTADOS.MUERTO,
    limite
  );
}

export function purgarHechos(dias = 7) {
  const corte = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
  const resultado = consultar0("DELETE FROM trabajos WHERE estado = ? AND actualizado_en < ?", ESTADOS.HECHO, corte);
  return resultado.changes ?? 0;
}

function consultar0(sql, ...parametros) {
  return ejecutarSql(sql, ...parametros);
}

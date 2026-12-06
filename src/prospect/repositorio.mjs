// Persistencia de prospectos. Una sola puerta a la tabla prospectos.
import { consultar, consultarUno, ejecutar, transaccion } from "../db/index.mjs";
import { ahora, nuevoId } from "../core/ids.mjs";

export function estaSuprimido(email) {
  const fila = consultarUno("SELECT id FROM supresiones WHERE email = ?", String(email).toLowerCase());
  return Boolean(fila);
}

export function yaConocido(email) {
  const fila = consultarUno("SELECT id FROM prospectos WHERE email = ?", String(email).toLowerCase());
  return fila?.id ?? null;
}

export function agregarSupresion({ email, motivo, origen = "manual" }) {
  const limpio = String(email).toLowerCase().trim();
  if (!limpio) return false;
  const existente = consultarUno("SELECT id FROM supresiones WHERE email = ?", limpio);
  if (existente) return false;
  ejecutar(
    "INSERT INTO supresiones (id, email, dominio, motivo, origen, creado_en) VALUES (?, ?, ?, ?, ?, ?)",
    nuevoId("supresion"),
    limpio,
    limpio.split("@")[1] ?? "",
    motivo,
    origen,
    ahora()
  );
  return true;
}

/**
 * Guarda un prospecto verificado. Devuelve { creado, id }.
 * No guarda si el correo esta suprimido o ya existe.
 */
export function guardarProspecto({
  email,
  empresa,
  sitioWeb,
  pais,
  ciudad,
  idioma,
  segmento,
  urlOrigenEmail,
  puntaje,
  notas,
}) {
  const limpio = String(email).toLowerCase().trim();
  if (!limpio || estaSuprimido(limpio)) return { creado: false, motivo: "suprimido" };

  const existente = yaConocido(limpio);
  if (existente) return { creado: false, motivo: "ya-existe", id: existente };

  const id = nuevoId("prospecto");
  const momento = ahora();
  try {
    ejecutar(
      `INSERT INTO prospectos (id, email, empresa, sitio_web, pais, ciudad, idioma, segmento,
                               url_origen_email, verificado_en, estado, puntaje, notas, creado_en, actualizado_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'nuevo', ?, ?, ?, ?)`,
      id,
      limpio,
      empresa,
      sitioWeb,
      pais,
      ciudad,
      idioma,
      segmento,
      urlOrigenEmail,
      momento,
      puntaje,
      notas,
      momento,
      momento
    );
    return { creado: true, id };
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) return { creado: false, motivo: "ya-existe" };
    throw error;
  }
}

export function marcarEstado(id, estado, { puntaje = null } = {}) {
  const momento = ahora();
  if (puntaje === null) {
    ejecutar("UPDATE prospectos SET estado = ?, actualizado_en = ? WHERE id = ?", estado, momento, id);
  } else {
    ejecutar("UPDATE prospectos SET estado = ?, puntaje = ?, actualizado_en = ? WHERE id = ?", estado, puntaje, momento, id);
  }
}

export function registrarContacto(id) {
  const momento = ahora();
  ejecutar(
    "UPDATE prospectos SET estado = 'contactado', ultimo_contacto_en = ?, actualizado_en = ? WHERE id = ?",
    momento,
    momento,
    id
  );
}

export function listosParaContactar({ pais = null, limite = 50 } = {}) {
  if (pais) {
    return consultar(
      "SELECT * FROM prospectos WHERE estado = 'calificado' AND pais = ? ORDER BY puntaje DESC LIMIT ?",
      pais,
      limite
    );
  }
  return consultar(
    "SELECT * FROM prospectos WHERE estado = 'calificado' ORDER BY puntaje DESC LIMIT ?",
    limite
  );
}

export function resumenProspectos() {
  const filas = consultar("SELECT estado, COUNT(*) AS n FROM prospectos GROUP BY estado");
  const resumen = { nuevo: 0, calificado: 0, contactado: 0, respondio: 0, cliente: 0, descartado: 0 };
  for (const fila of filas) resumen[fila.estado] = fila.n;
  return resumen;
}

export function contarPorPais() {
  return consultar(
    "SELECT pais, COUNT(*) AS n FROM prospectos WHERE estado IN ('nuevo','calificado') GROUP BY pais ORDER BY n DESC"
  );
}

/**
 * Guarda en lote dentro de una transaccion. Si un prospecto falla,
 * no rompe el lote entero.
 */
export function guardarLote(prospectos) {
  return transaccion(() => {
    const creados = [];
    for (const prospecto of prospectos) {
      const resultado = guardarProspecto(prospecto);
      if (resultado.creado) creados.push(resultado.id);
    }
    return creados;
  });
}

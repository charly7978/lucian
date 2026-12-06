// Redactor: genera el mensaje, lo pasa por la guarda y, si algo falla,
// le devuelve al modelo la lista de problemas para que lo corrija.
// Maximo dos intentos: no se insiste hasta el infinito.
import { generarJson } from "../ai/cliente.mjs";
import { revisarMensaje } from "./guardas.mjs";
import {
  firmaPara,
  IDIOMA_POR_MERCADO,
  sistemaDeRedaccion,
  usuarioDeCorreccion,
  usuarioDeRedaccion,
} from "./instrucciones.mjs";

export const MAX_INTENTOS_REDACCION = 2;

function normalizarCuerpo(texto) {
  return String(texto ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function asegurarFirma(cuerpo, idioma, { marca, direccion, sitio }) {
  const texto = normalizarCuerpo(cuerpo);
  const bajo = texto.toLowerCase();
  const yaTieneBaja = firmaPara(idioma).slice(0, 25).toLowerCase();
  const piezas = [];

  if (!bajo.includes(String(marca).toLowerCase())) piezas.push(marca);
  if (direccion && !bajo.includes(direccion.toLowerCase())) piezas.push(direccion);
  if (sitio && !bajo.includes(sitio.toLowerCase())) piezas.push(sitio);
  if (!bajo.includes(yaTieneBaja)) piezas.push(firmaPara(idioma));

  if (piezas.length === 0) return texto;
  return `${texto}\n\n${piezas.join("\n")}`;
}

/**
 * Genera un mensaje listo para encolar, o falla con el informe completo.
 * Devuelve { ok, asunto, cuerpo, veredicto, intentos }.
 */
export async function redactar({
  prospecto,
  producto,
  mercado,
  marca,
  nombreRemitente,
  sitio,
  direccion,
  precioTexto = "",
  opciones = {},
}) {
  const idioma = IDIOMA_POR_MERCADO[mercado] ?? "es";
  const segmento = prospecto.segmento || "negocio de iluminación o interiorismo";

  const sistema = sistemaDeRedaccion({ idioma, mercado, segmento, marca, nombreRemitente, sitio, direccion });
  const usuario = usuarioDeRedaccion({
    empresa: prospecto.empresa,
    sitioComprador: prospecto.sitio_web,
    ciudad: prospecto.ciudad,
    segmento,
    notaComprador: prospecto.notas,
    producto,
    precioTexto,
  });

  let asunto = "";
  let cuerpo = "";
  let veredicto = null;

  for (let intento = 1; intento <= MAX_INTENTOS_REDACCION; intento++) {
    const peticion =
      intento === 1
        ? usuario
        : usuarioDeCorreccion({ asunto, cuerpo, problemas: veredicto.problemas.filter((p) => p.gravedad !== "aviso") });

    let respuesta;
    try {
      respuesta = await generarJson({
        sistema,
        usuario: peticion,
        opciones: { ...opciones, temperatura: intento === 1 ? 0.75 : 0.5 },
      });
    } catch (error) {
      return { ok: false, asunto, cuerpo, veredicto, intentos: intento, error: error.message };
    }

    asunto = String(respuesta.asunto ?? "").trim();
    cuerpo = asegurarFirma(respuesta.cuerpo ?? "", idioma, { marca, direccion, sitio });

    veredicto = revisarMensaje({
      asunto,
      cuerpo,
      idioma,
      mercado,
      monedaMercado: monedaDe(mercado),
      empresaDestinatario: prospecto.empresa,
      marca,
      sitioRemitente: sitio,
      nombreRemitente,
    });

    if (veredicto.ok) {
      return { ok: true, asunto, cuerpo, veredicto, intentos: intento, idioma };
    }
  }

  return { ok: false, asunto, cuerpo, veredicto, intentos: MAX_INTENTOS_REDACCION, idioma };
}

const MONEDA_POR_MERCADO = {
  AR: "ARS", UY: "USD", CL: "USD", PY: "USD", BO: "USD", PE: "USD", CO: "USD", MX: "USD",
  ES: "EUR", PT: "EUR", DE: "EUR", FR: "EUR", IT: "EUR", NL: "EUR", DK: "EUR", SE: "EUR",
  US: "USD", GB: "GBP", AU: "AUD", AE: "USD",
};

export function monedaDe(mercado) {
  return MONEDA_POR_MERCADO[mercado] ?? "USD";
}

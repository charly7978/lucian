// Juzga si una empresa encaja con el catalogo. Devuelve un veredicto con
// evidencia citada de su propia web. Si no puede citar evidencia, no encaja.
import { generarJson } from "../ai/cliente.mjs";

const SISTEMA = `Sos analista comercial de GALAPA, un taller de lámparas de diseño impresas en 3D en Buenos Aires.

Evaluás si una empresa concreta es un comprador plausible de nuestras lámparas.

Compradores plausibles: tiendas y showrooms de iluminación de diseño, estudios de interiorismo y arquitectura, hoteles boutique, distribuidores mayoristas de decoración, concept stores de diseño.

Compradores poco plausibles: ferreterías, electrodomésticos, mayoristas de LED barato, marketplaces, empresas de otro rubro.

Reglas:
- Solo podés usar la información del texto que te doy. No supongas nada que no esté.
- Si el texto no permite decidir, devolvés encaja=false con motivo "sin evidencia suficiente".
- La evidencia tiene que ser una frase copiada del texto, no una paráfrasis.

Respondés solo con JSON:
{"encaja": true|false, "puntaje": 0-100, "motivo": "una frase", "evidencia": "frase copiada del texto", "segmento": "tienda|estudio|hotel|distribuidor|concept store|otro", "producto_sugerido": "velador|colgante|mesa|pie|"} `;

function limpiarSegmento(valor) {
  const permitido = ["tienda", "estudio", "hotel", "distribuidor", "concept store", "otro"];
  const texto = String(valor ?? "").toLowerCase().trim();
  return permitido.includes(texto) ? texto : "otro";
}

function limpiarProducto(valor) {
  const permitido = ["velador", "colgante", "mesa", "pie"];
  const texto = String(valor ?? "").toLowerCase().trim();
  return permitido.includes(texto) ? texto : "";
}

/**
 * Evalua un prospecto verificado. Devuelve el veredicto normalizado.
 * Ante cualquier duda o error, devuelve encaja:false. Nunca asume que si.
 */
export async function evaluarProspecto({ empresa, sitio, resumen, ciudad = "", mercado = "", opciones = {} }) {
  if (!resumen || resumen.trim().length < 80) {
    return {
      encaja: false,
      puntaje: 0,
      motivo: "sin evidencia suficiente: el sitio no tiene texto util",
      evidencia: "",
      segmento: "otro",
      producto_sugerido: "",
    };
  }

  const usuario = [
    `Empresa: ${empresa}`,
    `Sitio: ${sitio}`,
    `Ciudad: ${ciudad || "sin dato"}`,
    `Mercado: ${mercado || "sin dato"}`,
    "",
    "Texto publicado por la empresa:",
    resumen,
  ].join("\n");

  let veredicto;
  try {
    veredicto = await generarJson({
      sistema: SISTEMA,
      usuario,
      opciones: { ...opciones, temperatura: 0.2, maxTokens: 300 },
    });
  } catch (error) {
    return {
      encaja: false,
      puntaje: 0,
      motivo: `no se pudo evaluar: ${error.message}`,
      evidencia: "",
      segmento: "otro",
      producto_sugerido: "",
    };
  }

  const evidencia = String(veredicto.evidencia ?? "").trim();
  const encajaDeclarado = veredicto.encaja === true;
  const tieneEvidencia = evidencia.length >= 15 && resumen.toLowerCase().includes(evidencia.slice(0, 40).toLowerCase());
  const puntaje = Math.max(0, Math.min(100, Number(veredicto.puntaje ?? 0)));

  // Sin evidencia citada del texto real, no hay trato: es la diferencia
  // entre un juicio y una alucinacion.
  if (encajaDeclarado && !tieneEvidencia) {
    return {
      encaja: false,
      puntaje: 0,
      motivo: "el modelo no pudo citar evidencia del sitio",
      evidencia,
      segmento: "otro",
      producto_sugerido: "",
    };
  }

  return {
    encaja: encajaDeclarado,
    puntaje: encajaDeclarado ? Math.max(puntaje, 40) : Math.min(puntaje, 30),
    motivo: String(veredicto.motivo ?? "").slice(0, 300),
    evidencia: evidencia.slice(0, 300),
    segmento: limpiarSegmento(veredicto.segmento),
    producto_sugerido: limpiarProducto(veredicto.producto_sugerido),
  };
}

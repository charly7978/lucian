// Guarda de calidad: nada sale si no pasa.
// Cada regla existe porque el sistema viejo fallo exactamente en eso.
import { coincideIdioma, nombreIdioma } from "./idioma.mjs";

export const LIMITES = {
  asuntoMin: 8,
  asuntoMax: 110,
  cuerpoMin: 280,
  cuerpoMax: 3200,
  puntajeMinimo: 70,
};

const BAJAS = {
  es: ["baja", "no recibir más", "no recibir mas", "no volver a escribir", "darme de baja"],
  en: ["unsubscribe", "opt out", "opt-out", "remove me", "stop receiving", "no further"],
  pt: ["cancelar", "não receber", "nao receber", "descadastrar", "remover"],
  it: ["cancellare", "non ricevere", "rimuovere", "annullare"],
  fr: ["désabonner", "desabonner", "ne plus recevoir", "supprimer"],
  de: ["abmelden", "nicht mehr erhalten", "keine weiteren"],
};

const ETIQUETAS_INTERNAS = /^\s*(encaje|puntaje|score|nota|fuente|motivo|análisis|analisis|json|asunto|cuerpo|borrador|justificación|justificacion|si el comprador|el comprador)\s*:/i;
const PLACEHOLDERS = [
  { patron: /\[[^\]\n]{1,40}\]/, motivo: "corchete sin reemplazar" },
  { patron: /\{\{?[^}\n]{1,40}\}\}?/, motivo: "llave sin reemplazar" },
  { patron: /%[sd]\b/, motivo: "formato sin reemplazar" },
  { patron: /\bNOMBRE\b|\bEMPRESA\b|\bCIUDAD\b/, motivo: "campo de plantilla" },
  { patron: /estimad[oa]\s*,/i, motivo: "saludo sin nombre" },
  { patron: /hola\s*,\s*$/im, motivo: "saludo sin nombre" },
];

const SENALES_BUSQUEDA = /\b(busca|buscar|cómo|como llegar|que producto|precio de|mejores|dónde comprar|donde comprar)\b/i;

function agregar(problemas, codigo, gravedad, detalle) {
  problemas.push({ codigo, gravedad, detalle });
}

function contieneBaja(cuerpo, idioma) {
  const lista = BAJAS[idioma] ?? BAJAS.es;
  const texto = String(cuerpo).toLowerCase();
  return lista.some((frase) => texto.includes(frase));
}

function montosDeDinero(cuerpo) {
  const coincidencias = String(cuerpo).match(/(?:\$|USD|EUR|ARS|U\$S)\s?[\d.,]{3,}/gi) ?? [];
  return coincidencias.map((texto) => texto.trim());
}

function montoEsEnPesos(monto) {
  return /\$\s?[\d]{1,3}(\.\d{3})+/.test(monto) || /\$\s?[\d]{5,}/.test(monto);
}

/**
 * Revisa un mensaje antes de encolarlo. Devuelve el veredicto completo.
 * Si hay un solo problema bloqueante, el mensaje no se envia.
 */
export function revisarMensaje({
  asunto = "",
  cuerpo = "",
  idioma = "es",
  mercado = "AR",
  monedaMercado = "ARS",
  empresaDestinatario = "",
  marca = "",
  sitioRemitente = "",
  nombreRemitente = "",
}) {
  const problemas = [];
  const textoAsunto = String(asunto).trim();
  const textoCuerpo = String(cuerpo).trim();

  // --- Asunto ---
  if (textoAsunto === "") {
    agregar(problemas, "asunto-vacio", "bloqueante", "El mensaje no tiene asunto.");
  } else {
    if (textoAsunto.length < LIMITES.asuntoMin) {
      agregar(problemas, "asunto-corto", "bloqueante", `Asunto demasiado corto: "${textoAsunto}".`);
    }
    if (textoAsunto.length > LIMITES.asuntoMax) {
      agregar(problemas, "asunto-largo", "grave", `Asunto de ${textoAsunto.length} caracteres.`);
    }
    if (textoAsunto === textoAsunto.toUpperCase() && textoAsunto.length > 12) {
      agregar(problemas, "asunto-gritado", "grave", "El asunto esta en mayusculas.");
    }
    if (textoAsunto === textoAsunto.toLowerCase() && textoAsunto.length > 15) {
      agregar(problemas, "asunto-minusculas", "grave", "El asunto esta todo en minusculas.");
    }
    if (SENALES_BUSQUEDA.test(textoAsunto)) {
      agregar(problemas, "asunto-busqueda", "bloqueante", `El asunto parece una consulta: "${textoAsunto}".`);
    }
    if (/\?$/.test(textoAsunto)) {
      agregar(problemas, "asunto-pregunta", "grave", "El asunto es una pregunta.");
    }
  }

  // --- Cuerpo ---
  if (textoCuerpo === "") {
    agregar(problemas, "cuerpo-vacio", "bloqueante", "El mensaje no tiene cuerpo.");
  } else {
    if (textoCuerpo.length < LIMITES.cuerpoMin) {
      agregar(problemas, "cuerpo-corto", "bloqueante", `Cuerpo de ${textoCuerpo.length} caracteres: no alcanza.`);
    }
    if (textoCuerpo.length > LIMITES.cuerpoMax) {
      agregar(problemas, "cuerpo-largo", "grave", `Cuerpo de ${textoCuerpo.length} caracteres.`);
    }
    if (textoCuerpo.includes("```")) {
      agregar(problemas, "bloque-codigo", "bloqueante", "El cuerpo contiene un bloque de codigo.");
    }
    for (const linea of textoCuerpo.split("\n")) {
      if (ETIQUETAS_INTERNAS.test(linea)) {
        agregar(problemas, "razonamiento-filtrado", "bloqueante", `El cuerpo filtra una etiqueta interna: "${linea.slice(0, 60)}".`);
        break;
      }
    }
    for (const regla of PLACEHOLDERS) {
      if (regla.patron.test(textoCuerpo) || regla.patron.test(textoAsunto)) {
        agregar(problemas, "placeholder", "bloqueante", `Quedo un campo sin completar: ${regla.motivo}.`);
        break;
      }
    }
    if (/"asunto"\s*:/.test(textoCuerpo) || /"cuerpo"\s*:/.test(textoCuerpo)) {
      agregar(problemas, "json-filtrado", "bloqueante", "El cuerpo contiene el JSON crudo del modelo.");
    }
  }

  // --- Idioma ---
  if (textoCuerpo.length > 0) {
    const verificacion = coincideIdioma(textoCuerpo, idioma);
    if (!verificacion.coincide) {
      agregar(
        problemas,
        "idioma-incorrecto",
        "grave",
        `El cuerpo parece estar en ${nombreIdioma(verificacion.detectado)} y se esperaba ${nombreIdioma(idioma)}.`
      );
    }
  }

  // --- Precio y moneda ---
  const montos = montosDeDinero(textoCuerpo);
  if (monedaMercado !== "ARS" && montos.some(montoEsEnPesos)) {
    agregar(problemas, "precio-en-pesos", "bloqueante", "El mensaje cotiza en pesos a un mercado que no usa pesos.");
  }
  if (/\bARS\b/.test(textoCuerpo) && monedaMercado !== "ARS") {
    agregar(problemas, "moneda-ars-fuera", "bloqueante", "Menciona ARS a un mercado que no es Argentina.");
  }

  // --- Cumplimiento ---
  if (textoCuerpo.length > 0 && !contieneBaja(textoCuerpo, idioma)) {
    agregar(problemas, "sin-baja", "bloqueante", "El mensaje no ofrece una forma de darse de baja.");
  }
  const firma = [marca, nombreRemitente, sitioRemitente].filter(Boolean);
  if (firma.length > 0) {
    const tieneFirma = firma.some((valor) => textoCuerpo.includes(valor));
    if (!tieneFirma) {
      agregar(problemas, "sin-firma", "grave", "El mensaje no identifica al remitente ni su sitio.");
    }
  }

  // --- Contexto ---
  if (empresaDestinatario && !textoCuerpo.toLowerCase().includes(empresaDestinatario.toLowerCase())) {
    agregar(problemas, "sin-mencion-destinatario", "aviso", "El mensaje no menciona a la empresa destinataria.");
  }
  if (/!{3,}/.test(textoCuerpo)) {
    agregar(problemas, "signos-excesivos", "aviso", "Exceso de signos de exclamacion.");
  }
  if (mercado !== "AR" && /\b(buenos aires|argentina)\b/i.test(textoCuerpo) && !/\b(hecho|fabricado|disenado|diseñado|designed|made|made in)\b/i.test(textoCuerpo)) {
    agregar(problemas, "origen-sin-contexto", "aviso", "Menciona Argentina sin explicar por que le conviene al comprador.");
  }

  // --- Veredicto ---
  const bloqueantes = problemas.filter((problema) => problema.gravedad === "bloqueante").length;
  const graves = problemas.filter((problema) => problema.gravedad === "grave").length;
  const avisos = problemas.filter((problema) => problema.gravedad === "aviso").length;
  const puntaje = Math.max(0, 100 - bloqueantes * 45 - graves * 15 - avisos * 5);

  return {
    ok: bloqueantes === 0 && puntaje >= LIMITES.puntajeMinimo,
    puntaje,
    bloqueantes,
    graves,
    avisos,
    problemas,
  };
}

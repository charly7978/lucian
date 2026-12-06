// Abre el sitio real de una empresa y extrae lo que publica:
// titulo, texto para evaluar y correos de contacto.
// Si el sitio no responde, el prospecto no existe. No se inventa nada.
import { dominioDe, extraerCorreos, extraerResumen, extraerTitulo } from "./extractor.mjs";

const AGENTE = "Mozilla/5.0 (compatible; GALAPA-catalogo/1.0; +https://galapa.com.ar)";
const TIEMPO_LIMITE_MS = 15000;
const TAMANIO_MAXIMO = 900000;

function urlValida(url) {
  try {
    const objeto = new URL(url);
    return objeto.protocol === "http:" || objeto.protocol === "https:";
  } catch {
    return false;
  }
}

async function pedir(url) {
  const respuesta = await fetch(url, {
    headers: {
      "User-Agent": AGENTE,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "es,en;q=0.8",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(TIEMPO_LIMITE_MS),
  });

  const tipo = respuesta.headers.get("content-type") ?? "";
  if (!tipo.includes("html")) {
    return { ok: false, motivo: `no es HTML (${tipo.split(";")[0] || "sin tipo"})`, estado: respuesta.status };
  }
  if (!respuesta.ok) {
    return { ok: false, motivo: `respondio ${respuesta.status}`, estado: respuesta.status };
  }

  const texto = (await respuesta.text()).slice(0, TAMANIO_MAXIMO);
  return { ok: true, html: texto, estado: respuesta.status, urlFinal: respuesta.url };
}

/**
 * Verifica un sitio y devuelve todo lo que se pudo comprobar.
 * Nunca lanza: devuelve ok:false con el motivo.
 */
export async function verificarSitio(url, { dominioEsperado = "" } = {}) {
  if (!urlValida(url)) {
    return { ok: false, url, motivo: "URL invalida", titulo: "", resumen: "", correos: [], dominio: "" };
  }

  const dominio = dominioEsperado || dominioDe(url);

  let resultado;
  try {
    resultado = await pedir(url);
  } catch (error) {
    const motivo = error.name === "TimeoutError" ? "no respondio a tiempo" : error.message;
    return { ok: false, url, motivo, titulo: "", resumen: "", correos: [], dominio };
  }

  if (!resultado.ok) {
    return { ok: false, url, motivo: resultado.motivo, titulo: "", resumen: "", correos: [], dominio };
  }

  const titulo = extraerTitulo(resultado.html);
  const resumen = extraerResumen(resultado.html);
  let correos = extraerCorreos(resultado.html, dominio);

  // Si la home no publica correo, se prueba la pagina de contacto.
  if (correos.length === 0) {
    const base = new URL(resultado.urlFinal ?? url);
    for (const ruta of ["/contacto", "/contact", "/contacto/", "/contact/", "/quienes-somos"]) {
      try {
        const contacto = await pedir(new URL(ruta, base).toString());
        if (!contacto.ok) continue;
        correos = extraerCorreos(contacto.html, dominio);
        if (correos.length > 0) break;
      } catch {
        // Se sigue con la proxima ruta.
      }
    }
  }

  return {
    ok: true,
    url: resultado.urlFinal ?? url,
    estado: resultado.estado,
    titulo,
    resumen,
    correos,
    dominio,
    tieneCorreo: correos.length > 0,
  };
}

/**
 * Verifica varios sitios en serie con pausa, para no golpear servidores
 * ni levantar sospechas de scraping.
 */
export async function verificarLote(urls, { pausaMs = 700, alTerminar = null } = {}) {
  const resultados = [];
  for (const url of urls) {
    const verificado = await verificarSitio(url);
    resultados.push(verificado);
    if (alTerminar) alTerminar(verificado, resultados.length, urls.length);
    if (pausaMs > 0) await new Promise((resolver) => setTimeout(resolver, pausaMs));
  }
  return resultados;
}

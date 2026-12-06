// Busca empresas reales en la web. Devuelve URLs, nunca contactos inventados.
// Dos motores: SearXNG (si esta configurado) y DuckDuckGo HTML como respaldo.
import { dominioDe } from "./extractor.mjs";

const AGENTE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36";
const TIEMPO_LIMITE_MS = 15000;

const DOMINIOS_DESCARTADOS = new Set([
  "duckduckgo.com", "google.com", "bing.com", "facebook.com", "instagram.com", "pinterest.com",
  "youtube.com", "twitter.com", "x.com", "linkedin.com", "wikipedia.org", "amazon.com",
  "mercadolibre.com", "mercadolibre.com.ar", "tripadvisor.com", "booking.com", "yelp.com",
  "houzz.com", "archdaily.com", "archello.com", "etsy.com", "aliexpress.com", "alibaba.com",
  "reddit.com", "tiktok.com", "blogspot.com", "wordpress.com", "medium.com",
]);

export function esDominioDescartado(url) {
  const dominio = dominioDe(url);
  if (!dominio) return true;
  for (const descartado of DOMINIOS_DESCARTADOS) {
    if (dominio === descartado || dominio.endsWith(`.${descartado}`)) return true;
  }
  return false;
}

function desescapar(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&")
    .replace(/&#x2F;/g, "/")
    .replace(/&#47;/g, "/")
    .replace(/"/g, '"')
    .replace(/'/g, "'");
}

function destinoReal(href) {
  const limpio = desescapar(href);
  // DuckDuckGo envuelve los resultados en /l/?uddg=
  if (limpio.startsWith("//duckduckgo.com/l/") || limpio.includes("uddg=")) {
    try {
      const url = new URL(limpio.startsWith("//") ? `https:${limpio}` : limpio);
      const real = url.searchParams.get("uddg");
      if (real) return real;
    } catch {
      return "";
    }
  }
  if (limpio.startsWith("/")) return "";
  return limpio;
}

/**
 * Busca en SearXNG. Devuelve [{url, titulo}] o [] si no esta disponible.
 */
async function buscarSearx(consulta, baseUrl, limite) {
  const url = `${baseUrl.replace(/\/$/, "")}/search?q=${encodeURIComponent(consulta)}&format=json&language=all`;
  const respuesta = await fetch(url, {
    headers: { "User-Agent": AGENTE, Accept: "application/json" },
    signal: AbortSignal.timeout(TIEMPO_LIMITE_MS),
  });
  if (!respuesta.ok) throw new Error(`SearXNG respondio ${respuesta.status}`);
  const datos = await respuesta.json();
  return (datos.results ?? []).slice(0, limite).map((item) => ({
    url: item.url ?? "",
    titulo: item.title ?? "",
  }));
}

/**
 * Busca en DuckDuckGo por su version HTML sin JavaScript.
 */
async function buscarDuckDuckGo(consulta, limite) {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(consulta)}`;
  const respuesta = await fetch(url, {
    headers: { "User-Agent": AGENTE, Accept: "text/html" },
    signal: AbortSignal.timeout(TIEMPO_LIMITE_MS),
  });
  if (!respuesta.ok) throw new Error(`DuckDuckGo respondio ${respuesta.status}`);
  const html = await respuesta.text();

  const resultados = [];
  const enlaces = html.matchAll(/<a[^>]+class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi);
  for (const enlace of enlaces) {
    const destino = destinoReal(enlace[1]);
    if (!destino || esDominioDescartado(destino)) continue;
    const titulo = desescapar(enlace[2]).replace(/<[^>]+>/g, "").trim();
    resultados.push({ url: destino, titulo });
    if (resultados.length >= limite) break;
  }
  return resultados;
}

/**
 * Ejecuta una busqueda con el mejor motor disponible.
 * Devuelve { ok, motor, resultados: [{url, titulo}], error }.
 */
export async function buscar(consulta, { limite = 12, searxUrl = "" } = {}) {
  if (searxUrl) {
    try {
      const resultados = await buscarSearx(consulta, searxUrl, limite);
      if (resultados.length > 0) return { ok: true, motor: "searxng", resultados, error: "" };
    } catch (error) {
      // Cae al respaldo.
      var errorSearx = error.message;
    }
  }

  try {
    const resultados = await buscarDuckDuckGo(consulta, limite);
    return {
      ok: resultados.length > 0,
      motor: "duckduckgo",
      resultados,
      error: resultados.length === 0 ? "sin resultados utiles" : "",
    };
  } catch (error) {
    return { ok: false, motor: "duckduckgo", resultados: [], error: error.message };
  }
}

/**
 * Genera las consultas de prospeccion para un mercado y un segmento.
 * Deliberadamente variadas: una sola consulta no alcanza para 500 por dia.
 */
export function consultasPara({ mercado, idioma, segmentos, ciudades = [] }) {
  const plantillas = {
    es: [
      "tiendas de iluminación de diseño {ciudad}",
      "showroom iluminación contemporánea {ciudad} contacto",
      "estudio de interiorismo {ciudad} proyectos iluminación",
      "hotel boutique {ciudad} diseño de interiores",
      "distribuidor mayorista lámparas decorativas {mercado}",
      "arquitectos iluminación a medida {ciudad}",
    ],
    en: [
      "designer lighting showroom {ciudad}",
      "contemporary lighting store {ciudad} contact",
      "interior design studio {ciudad} lighting projects",
      "boutique hotel interior design {ciudad}",
      "lighting wholesale distributor {mercado}",
      "architectural lighting specifier {ciudad}",
    ],
    pt: [
      "loja de iluminação de design {ciudad}",
      "showroom iluminação contemporânea {ciudad} contacto",
      "estúdio de interiores {ciudad} iluminação",
      "distribuidor de candeeiros {mercado}",
    ],
    it: [
      "negozio di illuminazione di design {ciudad}",
      "showroom illuminazione contemporanea {ciudad} contatti",
      "studio di interior design {ciudad} illuminazione",
    ],
  };

  const lista = plantillas[idioma] ?? plantillas.es;
  const consultas = [];
  for (const plantilla of lista) {
    for (const ciudad of ciudades.length > 0 ? ciudades : [""]) {
      for (const segmento of segmentos.length > 0 ? segmentos : [""]) {
        const consulta = plantilla
          .replace("{ciudad}", ciudad)
          .replace("{mercado}", mercado)
          .replace("{segmento}", segmento)
          .replace(/\s+/g, " ")
          .trim();
        consultas.push({ texto: consulta, market: mercado, ciudad, segmento });
      }
    }
  }
  return consultas;
}

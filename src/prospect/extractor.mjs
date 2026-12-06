// Extrae correos y datos de contacto del HTML real de una empresa.
// Regla: si el correo no esta publicado en la pagina, no existe.
const CORREO = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;

const DOMINIOS_BASURA = new Set([
  "example.com", "ejemplo.com", "dominio.com", "email.com", "tudominio.com", "sitio.com",
  "sentry.io", "wixpress.com", "googlemail.com", "w3.org", "schema.org", "wordpress.org",
  "cloudflare.com", "gstatic.com", "google.com", "facebook.com", "instagram.com",
]);

const PREFIJOS_BASURA = [
  "noreply", "no-reply", "donotreply", "postmaster", "abuse", "webmaster@wordpress",
  "sentry", "u003", "example", "test@", "your@", "nombre@", "email@", "correo@",
];

const EXTENSIONES_ARCHIVO = /\.(png|jpe?g|gif|webp|svg|css|js|json|woff2?|ttf|ico)$/i;

export function normalizarEmail(correo) {
  return String(correo ?? "").trim().toLowerCase();
}

export function esCorreoUtil(correo, dominioEsperado = "") {
  const limpio = normalizarEmail(correo);
  if (!limpio || !limpio.includes("@")) return false;
  if (limpio.length > 90) return false;
  if (EXTENSIONES_ARCHIVO.test(limpio)) return false;

  const [usuario, dominio] = limpio.split("@");
  if (!usuario || !dominio) return false;
  if (DOMINIOS_BASURA.has(dominio)) return false;
  if (PREFIJOS_BASURA.some((prefijo) => limpio.startsWith(prefijo))) return false;
  if (/^\d+$/.test(usuario)) return false;
  if (usuario.length < 2) return false;

  if (dominioEsperado) {
    const esperado = dominioEsperado.replace(/^www\./, "").toLowerCase();
    const coincide = dominio === esperado || dominio.endsWith(`.${esperado}`) || esperado.endsWith(`.${dominio}`);
    if (!coincide) return false;
  }

  return true;
}

function decodificarEntidades(texto) {
  return texto
    .replace(/&#64;/gi, "@")
    .replace(/&#46;/gi, ".")
    .replace(/&commat;/gi, "@")
    .replace(/&period;/gi, ".")
    .replace(/%40/g, "@");
}

/**
 * Devuelve todos los correos utiles del HTML, ordenados por prioridad:
 * primero los del dominio de la empresa y con prefijo comercial.
 */
export function extraerCorreos(html, dominioEsperado = "") {
  const texto = decodificarEntidades(String(html ?? ""));

  // Los enlaces mailto son la fuente mas confiable.
  const mailto = [...texto.matchAll(/mailto:([^"'?>\s]+)/gi)].map((coincidencia) => coincidencia[1]);
  const sueltos = texto.match(CORREO) ?? [];

  const candidatos = new Set();
  for (const correo of [...mailto, ...sueltos]) {
    const limpio = normalizarEmail(correo);
    if (esCorreoUtil(limpio, dominioEsperado)) candidatos.add(limpio);
  }

  const prioridad = (correo) => {
    const usuario = correo.split("@")[0];
    if (/^(info|contacto|contact|hola|hello|ventas|sales|comercial|compras|purchas)/.test(usuario)) return 0;
    if (/^(marketing|admin|administracion|office|tienda|shop)/.test(usuario)) return 1;
    return 2;
  };

  return [...candidatos].sort((a, b) => prioridad(a) - prioridad(b) || a.localeCompare(b));
}

export function dominioDe(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function limpiarTexto(html) {
  return String(html ?? "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function extraerTitulo(html) {
  const coincidencia = String(html ?? "").match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!coincidencia) return "";
  return limpiarTexto(coincidencia[1]).slice(0, 160);
}

/**
 * Resumen legible de la pagina para que el modelo juzgue si encaja.
 * No manda el HTML entero: seria carisimo y peor para el modelo.
 */
export function extraerResumen(html, maximo = 1400) {
  const meta = String(html ?? "").match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
  const partes = [];
  if (meta) partes.push(limpiarTexto(meta[1]));
  partes.push(limpiarTexto(html));
  return partes.join(" ").slice(0, maximo);
}

// Deteccion de idioma por palabras funcionales. No pretende ser exacta:
// sirve para frenar un mensaje enviado en el idioma equivocado, no para
// clasificar linguistica fina.
const MARCADORES = {
  es: ["que", "de", "para", "con", "los", "las", "una", "por", "como", "sus", "les", "nuestro", "lámpara", "lampara", "precio", "trabajo", "usted", "ustedes", "hola", "saludos"],
  en: ["the", "and", "for", "with", "you", "your", "our", "this", "that", "have", "from", "lamp", "price", "would", "could", "hello", "regards", "collection"],
  pt: ["que", "para", "com", "não", "nao", "uma", "dos", "das", "você", "voce", "nossa", "lâmpada", "lampada", "preço", "preco", "olá", "ola", "atenciosamente"],
  it: ["che", "per", "con", "gli", "una", "della", "nostro", "vostro", "lampada", "prezzo", "salve", "cordiali", "collezione", "siamo"],
  fr: ["que", "pour", "avec", "les", "des", "une", "nous", "votre", "notre", "lampe", "prix", "bonjour", "cordialement", "collection"],
  de: ["und", "der", "die", "das", "mit", "für", "fur", "nicht", "unsere", "ihre", "lampe", "preis", "hallo", "grüße", "grusse", "sammlung"],
};

const NOMBRES = { es: "espanol", en: "ingles", pt: "portugues", it: "italiano", fr: "frances", de: "aleman" };

function normalizar(texto) {
  return String(texto ?? "").toLowerCase();
}

function contarMarcadores(texto, codigo) {
  const palabras = normalizar(texto).match(/[a-záéíóúñãõçüß]+/g) ?? [];
  const conjunto = new Set(MARCADORES[codigo] ?? []);
  let total = 0;
  for (const palabra of palabras) {
    if (conjunto.has(palabra)) total++;
  }
  return total;
}

/**
 * Devuelve el codigo de idioma dominante y la confianza (0 a 1).
 * Si no hay texto suficiente, devuelve { codigo: "", confianza: 0 }.
 */
export function detectarIdioma(texto) {
  const limpio = String(texto ?? "").trim();
  if (limpio.length < 40) return { codigo: "", confianza: 0 };

  const puntajes = {};
  for (const codigo of Object.keys(MARCADORES)) {
    puntajes[codigo] = contarMarcadores(limpio, codigo);
  }

  const ordenados = Object.entries(puntajes).sort((a, b) => b[1] - a[1]);
  const [primero, segundo] = ordenados;
  if (!primero || primero[1] === 0) return { codigo: "", confianza: 0 };

  const ventaja = primero[1] - (segundo?.[1] ?? 0);
  const confianza = ventaja / (primero[1] + 1);
  return { codigo: primero[0], confianza: Number(confianza.toFixed(2)) };
}

export function nombreIdioma(codigo) {
  return NOMBRES[codigo] ?? codigo;
}

/**
 * Decide si el texto esta en el idioma esperado.
 * Devuelve { coincide, detectado, confianza }. Cuando no hay senal
 * suficiente, coincide = true y confianza baja: no se bloquea por duda.
 */
export function coincideIdioma(texto, esperado) {
  const deteccion = detectarIdioma(texto);
  if (!deteccion.codigo || deteccion.confianza < 0.25) {
    return { coincide: true, detectado: deteccion.codigo, confianza: deteccion.confianza };
  }
  return {
    coincide: deteccion.codigo === esperado,
    detectado: deteccion.codigo,
    confianza: deteccion.confianza,
  };
}

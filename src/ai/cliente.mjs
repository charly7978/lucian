// Cliente del modelo local (Ollama, endpoint compatible con OpenAI).
// Una sola puerta para todas las llamadas: tiempo limite, reintento y JSON.
const URL_POR_DEFECTO = "http://127.0.0.1:11434/v1";
const MODELO_POR_DEFECTO = "qwen3.5:9b-q4_K_M";
const TIEMPO_LIMITE_MS = 120000;

export function configuracionIA(sobreescribir = {}) {
  return {
    url: sobreescribir.url ?? process.env.LUCIAN_AI_BASE_URL ?? URL_POR_DEFECTO,
    modelo: sobreescribir.modelo ?? process.env.LUCIAN_AI_MODEL ?? MODELO_POR_DEFECTO,
    temperatura: sobreescribir.temperatura ?? 0.7,
    maxTokens: sobreescribir.maxTokens ?? 1200,
  };
}

async function llamarUnaVez({ url, modelo, temperatura, maxTokens, mensajes, json }) {
  const cuerpo = {
    model: modelo,
    messages: mensajes,
    temperature: temperatura,
    max_tokens: maxTokens,
    stream: false,
  };
  if (json) cuerpo.response_format = { type: "json_object" };

  const respuesta = await fetch(`${url.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(TIEMPO_LIMITE_MS),
  });

  if (!respuesta.ok) {
    const detalle = await respuesta.text().catch(() => "");
    throw new Error(`El modelo respondio ${respuesta.status}: ${detalle.slice(0, 300)}`);
  }

  const datos = await respuesta.json();
  const contenido = datos?.choices?.[0]?.message?.content;
  if (typeof contenido !== "string" || contenido.trim() === "") {
    throw new Error("El modelo devolvio una respuesta vacia");
  }
  return contenido.trim();
}

/**
 * Pide texto al modelo. Reintenta una vez ante fallo de red o respuesta vacia.
 * Devuelve el texto plano.
 */
export async function generar({ sistema, usuario, opciones = {}, json = false }) {
  const config = configuracionIA(opciones);
  const mensajes = [];
  if (sistema) mensajes.push({ role: "system", content: sistema });
  mensajes.push({ role: "user", content: usuario });

  let ultimoError = null;
  for (let intento = 1; intento <= 2; intento++) {
    try {
      return await llamarUnaVez({ ...config, mensajes, json });
    } catch (error) {
      ultimoError = error;
      if (intento === 2) break;
      await new Promise((resolver) => setTimeout(resolver, 1500));
    }
  }
  throw new Error(`No se pudo obtener respuesta del modelo: ${ultimoError?.message ?? "desconocido"}`);
}

/**
 * Pide JSON al modelo y lo devuelve ya parseado.
 * Tolera que el modelo envuelva la respuesta en bloques de markdown.
 */
export async function generarJson({ sistema, usuario, opciones = {} }) {
  const texto = await generar({ sistema, usuario, opciones, json: true });
  const limpio = texto
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    return JSON.parse(limpio);
  } catch {
    const inicio = limpio.indexOf("{");
    const fin = limpio.lastIndexOf("}");
    if (inicio >= 0 && fin > inicio) {
      return JSON.parse(limpio.slice(inicio, fin + 1));
    }
    throw new Error(`El modelo no devolvio JSON valido: ${limpio.slice(0, 200)}`);
  }
}

export async function modeloDisponible() {
  const config = configuracionIA();
  try {
    const respuesta = await fetch(`${config.url.replace(/\/v1\/?$/, "")}/api/tags`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!respuesta.ok) return { disponible: false, modelos: [], motivo: `estado ${respuesta.status}` };
    const datos = await respuesta.json();
    const modelos = (datos.models ?? []).map((modelo) => modelo.name);
    return { disponible: modelos.length > 0, modelos, motivo: "" };
  } catch (error) {
    return { disponible: false, modelos: [], motivo: error.message };
  }
}

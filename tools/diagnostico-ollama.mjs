#!/usr/bin/env node
// Diagnostico de inferencia. Separa tres cosas:
//  1. velocidad bruta de generacion
//  2. cuanto se pierde en "pensamiento" del modelo
//  3. si desactivar el razonamiento lo acelera
const BASE = "http://127.0.0.1:11434";

async function llamar(ruta, cuerpo) {
  const inicio = Date.now();
  const respuesta = await fetch(`${BASE}${ruta}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(180000),
  });
  const texto = await respuesta.text();
  return { ok: respuesta.ok, estado: respuesta.status, ms: Date.now() - inicio, cuerpo: texto };
}

async function prueba(nombre, cuerpo) {
  process.stdout.write(`${nombre.padEnd(46)} `);
  try {
    const resultado = await llamar("/api/generate", cuerpo);
    if (!resultado.ok) {
      console.log(`FALLA ${resultado.estado}`);
      return;
    }
    const datos = JSON.parse(resultado.cuerpo);
    const tokensSalida = datos.eval_count ?? 0;
    const msGeneracion = (datos.eval_duration ?? 0) / 1e6;
    const tokPorSegundo = msGeneracion > 0 ? (tokensSalida / (msGeneracion / 1000)).toFixed(1) : "?";
    const pensamiento = (datos.thinking ?? datos.response?.match?.(/^[\s\S]{0,0}/)) ? "con bloque de pensamiento" : "sin bloque separado";
    console.log(
      `${((resultado.ms) / 1000).toFixed(1)}s total · ${tokensSalida} tok · ${tokPorSegundo} tok/s · ${pensamiento}`
    );
    const muestra = String(datos.response ?? "").replace(/\s+/g, " ").slice(0, 90);
    console.log(`${"".padEnd(46)} texto: ${muestra}`);
  } catch (error) {
    console.log(`ERROR ${error.message}`);
  }
}

const PROMPT = "Escribí una sola frase saludando a una tienda de lámparas de Copenhague.";

console.log("Diagnostico de Ollama\n");

await prueba("1. base: qwen3.5:4b, 5 tokens", {
  model: "qwen3.5:4b",
  prompt: PROMPT,
  stream: false,
  options: { num_predict: 5, temperature: 0 },
});

await prueba("2. qwen3.5:4b con think:false", {
  model: "qwen3.5:4b",
  prompt: PROMPT,
  stream: false,
  think: false,
  options: { num_predict: 40, temperature: 0 },
});

await prueba("3. qwen3.5:4b con /no_think", {
  model: "qwen3.5:4b",
  prompt: `/no_think ${PROMPT}`,
  stream: false,
  options: { num_predict: 40, temperature: 0 },
});

await prueba("4. qwen3.5:4b normal, 150 tokens", {
  model: "qwen3.5:4b",
  prompt: PROMPT,
  stream: false,
  options: { num_predict: 150, temperature: 0.7 },
});

await prueba("5. galapa-local (0.5B) 150 tokens", {
  model: "galapa-local:latest",
  prompt: PROMPT,
  stream: false,
  options: { num_predict: 150, temperature: 0.7 },
});

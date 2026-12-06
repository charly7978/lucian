#!/usr/bin/env node
// Mide velocidad real de generación por modelo. Es la cuenta que decide
// si 500 correos por día son posibles en esta máquina.
const URL_BASE = process.env.LUCIAN_AI_BASE_URL ?? "http://127.0.0.1:11434/v1";
const MODELOS = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["qwen3.5:4b", "qwen3.5:9b-q4_K_M", "gemma4:12b"];

const PROMPT =
  "Escribí un párrafo de exactamente 80 palabras presentando un taller de lámparas de diseño impresas en 3D en Buenos Aires a una tienda de iluminación de Copenhague. Respondé solo con el párrafo.";

async function medir(modelo) {
  const inicio = Date.now();
  try {
    const respuesta = await fetch(`${URL_BASE.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: modelo,
        messages: [{ role: "user", content: PROMPT }],
        temperature: 0.7,
        max_tokens: 200,
        stream: false,
      }),
      signal: AbortSignal.timeout(300000),
    });

    if (!respuesta.ok) {
      const detalle = await respuesta.text().catch(() => "");
      return { modelo, ok: false, ms: Date.now() - inicio, error: `${respuesta.status} ${detalle.slice(0, 120)}` };
    }

    const datos = await respuesta.json();
    const uso = datos.usage ?? {};
    const tokens = uso.completion_tokens ?? 0;
    const ms = Date.now() - inicio;
    const porSegundo = tokens > 0 ? (tokens / (ms / 1000)).toFixed(1) : "?";

    return {
      modelo,
      ok: true,
      ms,
      tokens,
      porSegundo,
      texto: (datos.choices?.[0]?.message?.content ?? "").slice(0, 140).replace(/\s+/g, " "),
    };
  } catch (error) {
    return { modelo, ok: false, ms: Date.now() - inicio, error: error.message };
  }
}

console.log("Midiendo velocidad de generación (una llamada por modelo)...\n");

for (const modelo of MODELOS) {
  process.stdout.write(`${modelo.padEnd(22)} `);
  const resultado = await medir(modelo);
  if (!resultado.ok) {
    console.log(`FALLA en ${(resultado.ms / 1000).toFixed(0)}s: ${resultado.error}`);
    continue;
  }
  const segundos = (resultado.ms / 1000).toFixed(1);
  console.log(`${segundos}s · ${resultado.tokens} tokens · ${resultado.porSegundo} tok/s`);

  // Cuenta de producción: un correo real necesita ~450 tokens de salida.
  const tokensPorCorreo = 450;
  const segundosPorCorreo = resultado.tokens > 0 ? (resultado.ms / 1000 / resultado.tokens) * tokensPorCorreo : null;
  if (segundosPorCorreo) {
    const correosPorHora = Math.floor(3600 / segundosPorCorreo);
    console.log(`   ${"".padEnd(22)} estimado: ${segundosPorCorreo.toFixed(0)}s por correo → ${correosPorHora} correos/hora`);
    console.log(`   ${"".padEnd(22)} 500 correos/día requieren ${((segundosPorCorreo * 500) / 3600).toFixed(1)} horas de inferencia`);
  }
  console.log(`   ${"".padEnd(22)} muestra: ${resultado.texto}\n`);
}

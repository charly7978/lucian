#!/usr/bin/env node
// Comprueba que el modelo local responda y devuelva JSON utilizable.
import { generar, generarJson, modeloDisponible } from "../src/ai/cliente.mjs";

const disponible = await modeloDisponible();
console.log(`Ollama: ${disponible.disponible ? "disponible" : "NO disponible"} ${disponible.motivo}`);
console.log(`Modelos: ${disponible.modelos.join(", ")}`);

const modelo = process.argv[2] ?? process.env.LUCIAN_AI_MODEL ?? "qwen3.5:9b";
console.log(`\nProbando ${modelo}...`);

const inicio = Date.now();
const texto = await generar({
  sistema: "Respondes en espanol rioplatense, breve y concreto.",
  usuario: "En una sola frase, decime que hace atractiva una lampara de diseno impresa en 3D.",
  opciones: { modelo, temperatura: 0.6, maxTokens: 120 },
});
console.log(`\nRespuesta en ${Date.now() - inicio} ms:\n${texto}`);

const objeto = await generarJson({
  sistema: 'Respondes solo con JSON valido, sin explicaciones. Formato: {"encaja": true|false, "motivo": "..."}',
  usuario:
    "Un showroom de iluminacion de lujo en Milan, Italia. Vende marcas de autor. Le ofrecemos lamparas impresas en 3D hechas en Argentina. ¿Encaja?",
  opciones: { modelo, temperatura: 0.3, maxTokens: 200 },
});
console.log(`\nJSON:\n${JSON.stringify(objeto, null, 2)}`);

if (typeof objeto.encaja !== "boolean") {
  console.error("\nFALLA: el modelo no devolvio el campo booleano 'encaja'");
  process.exit(1);
}
console.log("\nEl modelo responde y devuelve JSON valido.");

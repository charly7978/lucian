#!/usr/bin/env node
// Alimenta la guarda con los correos reales que se enviaron mal
// y con mensajes correctos. Los malos deben bloquearse; los buenos, pasar.
import assert from "node:assert/strict";
import { revisarMensaje } from "../src/copy/guardas.mjs";

let pruebas = 0;
let fallos = 0;

function prueba(nombre, fn) {
  pruebas++;
  try {
    fn();
    console.log(`  ok   ${nombre}`);
  } catch (error) {
    fallos++;
    console.log(`  FALLA ${nombre}: ${error.message}`);
  }
}

const FIRMA_ES = "GALAPA · Lámparas de diseño impresas en 3D\nDante 3809, Santos Lugares, Buenos Aires\nhttps://galapa.com.ar\nSi preferís no recibir más mensajes, respondé BAJA y no vuelvo a escribirte.";
const FIRMA_EN = "GALAPA · Designer lamps, 3D printed in Argentina\nDante 3809, Santos Lugares, Buenos Aires\nhttps://galapa.com.ar\nIf you prefer not to receive further messages, reply UNSUBSCRIBE and I will not write again.";

prueba("bloquea el correo real con asunto de busqueda y cuerpo de razonamiento", () => {
  const veredicto = revisarMensaje({
    asunto: "busca local de iluminación en Buenos Aires",
    cuerpo: "Encaje: más de 60 años en Recoleta",
    idioma: "es",
    mercado: "AR",
    monedaMercado: "ARS",
  });
  assert.equal(veredicto.ok, false);
  const codigos = veredicto.problemas.map((problema) => problema.codigo);
  assert.ok(codigos.includes("asunto-busqueda"), "deberia detectar asunto de busqueda");
  assert.ok(codigos.includes("razonamiento-filtrado"), "deberia detectar razonamiento filtrado");
});

prueba("bloquea el correo real con placeholder [nombre]", () => {
  const veredicto = revisarMensaje({
    asunto: "Apertura del mensaje",
    cuerpo: "Hola [nombre]\n\nSi preferís no recibir más mensajes, respondé BAJA.",
    idioma: "es",
    mercado: "AR",
    monedaMercado: "ARS",
  });
  assert.equal(veredicto.ok, false);
  assert.ok(veredicto.problemas.some((problema) => problema.codigo === "placeholder"));
});

prueba("bloquea precios en pesos a un mercado europeo", () => {
  const veredicto = revisarMensaje({
    asunto: "Lámparas de diseño GALAPA para su catálogo",
    cuerpo:
      "Hola, equipo de Insolit BCN:\n\nSomos GALAPA, fabricamos lámparas de diseño impresas en 3D en Argentina. El velador SIRI está a $49.500 y queremos ofrecerlo en su showroom de Barcelona.\n\n¿Les interesa recibir la ficha técnica con medidas y terminaciones?\n\n" +
      FIRMA_ES,
    idioma: "es",
    mercado: "ES",
    monedaMercado: "EUR",
    empresaDestinatario: "Insolit BCN",
  });
  assert.equal(veredicto.ok, false);
  assert.ok(veredicto.problemas.some((problema) => problema.codigo === "precio-en-pesos"));
});

prueba("bloquea un cuerpo en espanol con asunto en ingles para mercado aleman", () => {
  const veredicto = revisarMensaje({
    asunto: "GALAPA lamps for your showroom",
    cuerpo:
      "Hola, equipo de Licht Haus:\n\nSomos GALAPA, fabricamos lámparas de diseño impresas en 3D en Argentina y queremos ofrecerle nuestra colección. Tenemos veladores, colgantes y lámparas de pie, todas impresas en PLA y armadas a mano en nuestro taller. Cada pieza se puede personalizar en color y terminación. Nos gustaría enviarle el catálogo completo con las fichas técnicas y los precios mayoristas para que evalúe sumar la línea a su showroom de Berlín.\n\n" +
      FIRMA_ES,
    idioma: "de",
    mercado: "DE",
    monedaMercado: "EUR",
    empresaDestinatario: "Licht Haus",
  });
  assert.equal(veredicto.ok, false);
  assert.ok(veredicto.problemas.some((problema) => problema.codigo === "idioma-incorrecto"));
});

prueba("bloquea un mensaje sin forma de darse de baja", () => {
  const veredicto = revisarMensaje({
    asunto: "Lámparas GALAPA para Estudio Moas",
    cuerpo:
      "Hola, equipo de Estudio Moas:\n\nSomos GALAPA, fabricamos lámparas de diseño impresas en 3D en Argentina, con taller propio en Santos Lugares. Tenemos veladores, colgantes y lámparas de pie en PLA, armadas a mano y personalizables en color. Para estudios de interiorismo como el suyo, podemos preparar fichas técnicas con medidas exactas y opciones de terminación a medida para cada proyecto. Si les sirve, les enviamos el catálogo completo con precios mayoristas.\n\nGALAPA · Lámparas de diseño impresas en 3D\nhttps://galapa.com.ar",
    idioma: "es",
    mercado: "AR",
    monedaMercado: "ARS",
    empresaDestinatario: "Estudio Moas",
  });
  assert.equal(veredicto.ok, false);
  assert.ok(veredicto.problemas.some((problema) => problema.codigo === "sin-baja"));
});

prueba("acepta un mensaje correcto en espanol para Argentina", () => {
  const veredicto = revisarMensaje({
    asunto: "Lámparas GALAPA para los proyectos de Estudio Moas",
    cuerpo:
      "Hola, equipo de Estudio Moas:\n\nSoy del taller GALAPA, en Santos Lugares. Diseñamos y fabricamos lámparas impresas en 3D: veladores, colgantes y lámparas de pie, con pantallas de PLA y armado a mano.\n\nLes escribo porque trabajan proyectos de interiorismo en Buenos Aires y una pieza de autor cambia el ambiente de un living o de un hall. El velador SIRI, por ejemplo, mide 35 centímetros de alto y se puede pedir en el color que necesiten para el proyecto.\n\nSi les interesa, les paso las fichas técnicas con medidas exactas y precios por cantidad.\n\n" +
      FIRMA_ES,
    idioma: "es",
    mercado: "AR",
    monedaMercado: "ARS",
    empresaDestinatario: "Estudio Moas",
    marca: "GALAPA",
    sitioRemitente: "https://galapa.com.ar",
  });
  assert.equal(veredicto.ok, true, JSON.stringify(veredicto.problemas));
});

prueba("acepta un mensaje correcto en ingles para Reino Unido", () => {
  const veredicto = revisarMensaje({
    asunto: "GALAPA 3D-printed lamps for your lighting collection",
    cuerpo:
      "Hello, Bright & Co team:\n\nI write from GALAPA, a small workshop in Buenos Aires, Argentina. We design and make lamps that are 3D printed in PLA and finished by hand: table lamps, pendants and floor lamps.\n\nI am writing because your shop curates contemporary lighting for residential projects. Each GALAPA piece can be produced in the colour and finish your client needs, and the shade is printed to order, so you are not carrying stock you cannot sell.\n\nWould you like the spec sheet with exact dimensions and the wholesale price list for the UK?\n\n" +
      FIRMA_EN,
    idioma: "en",
    mercado: "GB",
    monedaMercado: "GBP",
    empresaDestinatario: "Bright & Co",
    marca: "GALAPA",
    sitioRemitente: "https://galapa.com.ar",
  });
  assert.equal(veredicto.ok, true, JSON.stringify(veredicto.problemas));
});

prueba("detecta el JSON crudo del modelo en el cuerpo", () => {
  const veredicto = revisarMensaje({
    asunto: 'Borrador para el comprador',
    cuerpo:
      '{"asunto": "Hola", "cuerpo": "texto"}\n\nGALAPA https://galapa.com.ar. Si preferís no recibir más mensajes, respondé BAJA. Agregamos texto suficiente para que no falle por longitud, porque la guarda tambien mide el largo del mensaje antes de decidir si lo deja pasar o lo frena por completo.',
    idioma: "es",
    mercado: "AR",
    monedaMercado: "ARS",
  });
  assert.equal(veredicto.ok, false);
  assert.ok(veredicto.problemas.some((problema) => problema.codigo === "json-filtrado"));
});

console.log(`\n${pruebas - fallos}/${pruebas} pruebas pasaron`);
process.exit(fallos === 0 ? 0 : 1);

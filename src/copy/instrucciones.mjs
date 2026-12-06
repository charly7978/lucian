// Instrucciones del redactor. El mensaje no se arma con plantilla:
// se arma con el contexto del comprador y la costumbre de su pais.
export const GUIA_CULTURAL = {
  AR: "Trato directo y calido, voseo natural. Se valora el diseno de autor y el hecho en Argentina. Evitar formalidad excesiva y grandilocuencia.",
  UY: "Similar a Argentina pero mas sobrio. Trato cordial, sin exagerar. Se valora la calidad y la cercania.",
  CL: "Trato formal y respetuoso, tuteo moderado. Se valora la seriedad del proveedor y la claridad de condiciones.",
  PY: "Trato calido y directo. Precio y practicidad pesan mas que el relato de diseno.",
  BO: "Trato cordial y formal. Se valora la previsibilidad del envio.",
  PE: "Trato cordial, formal en lo comercial. Se valora el diseno y la posibilidad de personalizar.",
  CO: "Trato muy cordial y calido, con cortesia. Se valora la marca y el diseno contemporaneo.",
  MX: "Trato cordial y profesional, algo formal. Se valora el diseno de autor y la historia del taller.",
  ES: "Trato directo, tuteo. Se valora el diseno, la trazabilidad y la sostenibilidad. Evitar vender barato: no compiten por precio.",
  PT: "Trato cordial y formal. Escribir en portugues de Portugal, no de Brasil.",
  US: "Directo, breve, orientado al beneficio comercial. Sin rodeos. Un correo largo no se lee.",
  GB: "Cordial y educado, con understatement. Evitar superlativos. Escribir en ingles britanico (colour, programme).",
  IT: "Trato cordial y formal. Se valora el diseno y la artesania. Italiano correcto, sin regionalismos.",
  NL: "Muy directo. Se puede escribir en ingles; el holandes necesita precision que no conviene improvisar.",
  DK: "Directo y sobrio. Se valora el diseno funcional y la sostenibilidad. Escribir en ingles.",
  SE: "Directo y sobrio, similar a Dinamarca. Escribir en ingles.",
  AU: "Relajado y directo. Escribir en ingles australiano neutro.",
  AE: "Formal y respetuoso. Se valora la hospitalidad y el proyecto a medida. Escribir en ingles.",
};

export const IDIOMA_POR_MERCADO = {
  AR: "es", UY: "es", CL: "es", PY: "es", BO: "es", PE: "es", CO: "es", MX: "es",
  ES: "es", PT: "pt", US: "en", GB: "en", DE: "de", FR: "fr", IT: "it",
  NL: "en", DK: "en", SE: "en", AU: "en", AE: "en",
};

const NOMBRE_IDIOMA = {
  es: "español",
  en: "inglés",
  pt: "portugués",
  it: "italiano",
  fr: "francés",
  de: "alemán",
};

const BAJA = {
  es: "Si preferís no recibir más mensajes, respondé BAJA y no vuelvo a escribirte.",
  en: "If you would rather not receive further messages, reply UNSUBSCRIBE and I will not write again.",
  pt: "Se preferir não receber mais mensagens, responda CANCELAR e não volto a escrever.",
  it: "Se preferisce non ricevere altri messaggi, risponda ANNULLA e non scriverò più.",
  fr: "Si vous préférez ne plus recevoir de messages, répondez DÉSABONNER et je ne vous écrirai plus.",
  de: "Wenn Sie keine weiteren Nachrichten wünschen, antworten Sie mit ABMELDEN und ich schreibe nicht mehr.",
};

export function firmaPara(idioma) {
  return BAJA[idioma] ?? BAJA.es;
}

function linea(etiqueta, valor) {
  if (!valor) return "";
  return `- ${etiqueta}: ${valor}`;
}

/**
 * Arma el mensaje de sistema. Concentra las reglas duras y el tono local.
 * El modelo no decide precios, destinos ni a quien contactar: eso ya viene resuelto.
 */
export function sistemaDeRedaccion({ idioma, mercado, segmento, marca, nombreRemitente, sitio, direccion }) {
  const guia = GUIA_CULTURAL[mercado] ?? "";
  const nombreIdioma = NOMBRE_IDIOMA[idioma] ?? idioma;

  return `Escribís el primer correo de contacto comercial para ${marca}, un taller de lámparas de diseño impresas en 3D.

Escribís en ${nombreIdioma}. Todo el mensaje, incluido el asunto, va en ${nombreIdioma}.

El destinatario es un ${segmento} en ${mercado}. Costumbre del mercado: ${guia}

Reglas que no podés romper:
- No inventes precios, plazos, materiales, certificaciones, stock ni condiciones de envío.
- No uses el nombre de una persona si no lo tenés: saludá al equipo de la empresa.
- No escribas marcadores como [nombre] ni dejes ninguna parte sin completar.
- No incluyas código, JSON ni explicaciones sobre lo que estás haciendo.
- No prometas resultados ni ventas.
- Un solo llamado a la acción, concreto y fácil de responder.
- Entre 90 y 160 palabras en el cuerpo. Los correos largos no se leen.

Estructura: un saludo breve, una razón concreta por la que le escribís a ESA empresa, una referencia al producto con un dato real de su ficha, y una pregunta de cierre simple.

Identificación obligatoria al final:
${marca}
${direccion}
${sitio}
${firmaPara(idioma)}

El remitente se presenta como parte del taller ${marca}. No dice ser una inteligencia artificial ni el dueño.`;
}

export function usuarioDeRedaccion({ empresa, sitioComprador, ciudad, segmento, notaComprador, producto, precioTexto }) {
  const partes = [
    linea("Empresa destinataria", empresa),
    linea("Sitio del comprador", sitioComprador),
    linea("Ciudad", ciudad),
    linea("Tipo de negocio", segmento),
    linea("Lo que se sabe de esta empresa", notaComprador),
    "",
    linea("Producto a ofrecer", producto.nombre),
    linea("Categoría", producto.nicho),
    linea("Material", producto.material),
    linea("Medidas", producto.medidas),
    linea("Ficha del producto", producto.url),
    linea("Precio a mencionar", precioTexto),
  ].filter((lineaTexto) => lineaTexto !== "");

  partes.push("");
  partes.push('Respondé solo con un objeto JSON: {"asunto": "...", "cuerpo": "..."}');
  partes.push("El cuerpo usa saltos de línea reales. No agregues comentarios fuera del JSON.");

  return partes.join("\n");
}

export function usuarioDeCorreccion({ asunto, cuerpo, problemas }) {
  const lista = problemas.map((problema) => `- ${problema.detalle}`).join("\n");
  return `Este mensaje fue rechazado por control de calidad:

ASUNTO: ${asunto}

CUERPO:
${cuerpo}

Problemas detectados:
${lista}

Reescribí el mensaje completo corrigiendo todos los problemas. Mantené el idioma, el tono local y la firma.
Respondé solo con {"asunto": "...", "cuerpo": "..."}.`;
}

/* Redacción comercial real, escrita por el modelo para cada comprador.
   Nada de plantillas: el texto se estudia contra el sitio del destinatario,
   su país, su ciudad y su tipo de negocio, y se audita antes de salir.
   La voz es de GALAPA, nunca del dueño haciéndose pasar por el remitente. */
import { chat, isAIReady, resolveAIConfig } from './ai.mjs';
import { GALAPA_CATALOG_URL, galapaProductUrl } from './galapa-catalog.mjs';
import { auditOutreachEmail, buildOutreachEmail } from './outreach-copy.mjs';
import { systemFor } from './prompts.mjs';
import { truncate } from './util.mjs';

const SYSTEM = `Sos Lucian, una inteligencia artificial automática que redacta correos reales a compradores B2B (hoteles, tiendas, distribuidores, estudios) en nombre de GALAPA, fabricante argentino de lámparas de diseño impresas en 3D y armadas a mano.

REGLAS INNEGOCIABLES:
- Tu nombre es Lucian. Estás enviando este correo una inteligencia artificial automática, no una persona. NUNCA escribas "Soy Carlos Ameghino" ni te hagas pasar por el dueño, ni firmes "GALAPA" como si fueras un humano. Decí que sos una IA automática en nombre de GALAPA. Firmá "Lucian · IA automática de GALAPA".
- Idioma: el del país del comprador. Razoná la cercanía regional: no es lo mismo Brasil que Uruguay, ni España que Holanda. Usá giros locales sin perder profesionalismo.
- Primera frase: observación concreta y verificable sobre ESE negocio (su ciudad, su tipo de local, lo que publica). Si no tenés dato, no lo inventes: usá solo lo que te dan.
- Cuerpo: 140 a 220 palabras. Una idea de por qué esa lámpara encaja con ese comprador, datos del producto, precio si lo tenés, enlace exacto, una pregunta concreta de cierre.
- Sin adjetivos de relleno, sin "estimado", sin urgencia falsa, sin promesas de venta, sin hashtags, sin "esperamos que se encuentre bien".
- Incluí exactamente el enlace que te dan y una línea de baja.
- Devolvé SOLO JSON con {"subject":"...","body":"..."}. El subject máximo 90 caracteres.`;

function localeFor(country = '') {
  const value = String(country || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/brasil|brazil|portugal/.test(value)) return 'portugués';
  if (/italia|italy/.test(value)) return 'italiano';
  if (/chequia|czech/.test(value)) return 'checo';
  if (/espa|spain|argentina|uruguay|chile|mexico|colombia|peru|paraguay|bolivia|ecuador|venezuela/.test(value)) return 'español rioplatense/neutro según el país';
  return 'inglés';
}

export async function writeOutreach({ settings, product, buyer, brand, kind, evidence = '' }) {
  const fallback = buildOutreachEmail({ product, buyer, brand, kind });
  if (!isAIReady(settings)) return fallback;
  const url = galapaProductUrl(product?.storefront?.url) || GALAPA_CATALOG_URL;
  const price = product?.price ? `$${Number(product.price).toLocaleString('es-AR')}` : 'consultar precio';
  const prompt = `Comprador: ${buyer?.company || 'empresa'}. País: ${buyer?.country || 'no informado'}. Ciudad: ${buyer?.city || 'no informada'}. Tipo de negocio: ${buyer?.type || kind || 'minorista'}. Idioma del comprador: ${localeFor(buyer?.country)}.
Dato verificado de su sitio (usalo, no lo inventes): ${truncate(evidence || '', 600) || 'sin dato concreto'}.
Producto GALAPA: ${product?.name || 'lámpara de diseño'}. Precio: ${price}. Enlace exacto: ${url}.
Escribí el correo para ese comprador en ese país. No escribas como el dueño: escribí como el equipo de GALAPA.`;
  try {
    const result = await chat(resolveAIConfig(settings), {
      system: `${systemFor('redactor')}\n\n${SYSTEM}`,
      prompt,
      json: true,
      temperature: 0.7,
      maxTokens: 700,
    });
    const raw = String(result?.text || '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
    const start = raw.indexOf('{');
    const parsed = JSON.parse(raw.slice(start, raw.lastIndexOf('}') + 1));
    const copy = {
      subject: truncate(String(parsed.subject || '').trim(), 110),
      body: String(parsed.body || '').trim().replace(/\r\n/g, '\n'),
    };
    const audit = auditOutreachEmail({ ...copy, buyer, product });
    if (!audit.ok || !copy.body.includes(url) || /\bsoy carlos\b/i.test(copy.body)) return fallback;
    return copy;
  } catch {
    return fallback;
  }
}

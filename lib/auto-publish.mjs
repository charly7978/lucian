/* Publicación automática y gratuita: blog propio + Telegram + Mastodon opcional.
   Sin WhatsApp, sin Instagram, sin tareas manuales y sin pedir aprobación. */
import { chat, isAIReady, resolveAIConfig } from './ai.mjs';
import { galapaProductUrl, GALAPA_CATALOG_URL } from './galapa-catalog.mjs';
import { sendTelegramText } from './notify.mjs';
import { nowISO, truncate, uid } from './util.mjs';

const INTERVAL_MS = 3 * 3600000;
const MAX_POSTS = 400;
const FORMATS = [
  { kind: 'producto', label: 'Producto' },
  { kind: 'consejo', label: 'Consejo de diseño' },
  { kind: 'proyecto', label: 'Idea para proyectos' },
];

function pick(list, seed) {
  if (!list.length) return null;
  let hash = 0;
  for (const char of String(seed)) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return list[Math.abs(hash) % list.length];
}

function replaceVars(text, vars) {
  return String(text || '').replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? '');
}

function fallbackPost({ product, brand, market, format, language }) {
  const name = product?.name || 'lámparas GALAPA';
  const price = product?.price ? ` Precio de lista: $${Number(product.price).toLocaleString('es-AR')}.` : '';
  const url = galapaProductUrl(product?.storefront?.url) || GALAPA_CATALOG_URL;
  const city = brand?.city || 'Santos Lugares';
  if (language === 'en') {
    const bodies = {
      producto: `${name}: designed and hand assembled in ${city}. Specs, photos and online purchase: ${url}${price}`,
      consejo: `A lamp changes a room before furniture does. Start with the light, then choose the pieces around it. ${name} is a good place to begin: ${url}`,
      proyecto: `For hotels, studios and shops, a repeatable lighting detail makes every room feel part of the same story. Ask for a quantity quote for ${name}: ${url}`,
    };
    return { title: `${name} · GALAPA`, text: bodies[format] || bodies.producto };
  }
  const bodies = {
    producto: `${name}: diseñada y armada a mano en ${city}. Ficha, fotos y compra online: ${url}${price}`,
    consejo: `Una lámpara cambia un ambiente antes que los muebles. Empezá por la luz y después elegí el resto. ${name} es un buen punto de partida: ${url}`,
    proyecto: `Para hoteles, estudios y tiendas, repetir un detalle de luz hace que todos los ambientes parezcan parte de la misma historia. Consultá por cantidad de ${name}: ${url}`,
  };
  return { title: `${name} · GALAPA`, text: bodies[format] || bodies.producto };
}

const AI_SYSTEM = 'Sos el redactor de GALAPA, fabricante argentino de lámparas de diseño impresas en 3D y armadas a mano. Escribí publicaciones reales, concretas y breves para atraer compradores mayoristas, hoteles, tiendas y estudios de interiorismo. Nunca inventes datos, precios ni testimonios. Usá solo los datos que te dan. Sin hashtags de relleno, sin promesas de venta, sin spam. Devolvé SOLO JSON con {"title":"...","text":"..."}.';

async function aiPost({ settings, product, brand, market, format, language }) {
  if (!isAIReady(settings)) return null;
  const vars = {
    product: product?.name || 'lámpara GALAPA',
    price: product?.price ? `$${Number(product.price).toLocaleString('es-AR')}` : 'precio a consultar',
    url: galapaProductUrl(product?.storefront?.url) || GALAPA_CATALOG_URL,
    brand: brand?.name || 'GALAPA',
    maker: brand?.maker || 'Carlos Ameghino',
    city: brand?.city || 'Santos Lugares',
    market: market || 'Argentina',
    format,
    language,
  };
  const prompt = `Mercado: ${vars.market}. Idioma: ${language}. Formato: ${format}.
Producto: ${vars.product}. Precio: ${vars.price}. Enlace: ${vars.url}.
Escribí una publicación de 60 a 110 palabras para ${market || 'compradores de diseño'} que invite a consultar por cantidad o a comprar online.
Incluí el enlace exacto. Título hasta 80 caracteres.`;
  try {
    const result = await chat(resolveAIConfig(settings), {
      system: AI_SYSTEM,
      prompt,
      json: true,
      temperature: 0.6,
      maxTokens: 400,
    });
    const raw = String(result?.text || '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
    const start = raw.indexOf('{');
    const json = JSON.parse(raw.slice(start, raw.lastIndexOf('}') + 1));
    const text = truncate(String(json.text || '').trim(), 1800);
    if (text.length < 60 || !text.includes(vars.url)) return null;
    return { title: truncate(String(json.title || vars.product).trim(), 100), text };
  } catch {
    return null;
  }
}

export function postText(post) {
  return `**${post.title}**\n\n${post.text}`;
}

export class AutoPublisher {
  constructor({ store, notify } = {}) {
    this.store = store;
    this.notify = notify;
    this.timer = null;
    this.busy = false;
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => { this.tick().catch(() => {}); }, INTERVAL_MS);
    this.timer.unref?.();
    setTimeout(() => { this.tick().catch(() => {}); }, 15000).unref?.();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick(settings = this.store.settings()) {
    if (this.busy || settings.publishing?.auto === false) return { created: 0 };
    this.busy = true;
    try {
      const meta = this.store.get('meta') || {};
      const last = Date.parse(meta.lastAutoPublish || 0) || 0;
      if (Date.now() - last < INTERVAL_MS) return { created: 0 };
      await this.store.setMeta({ lastAutoPublish: nowISO() });
      const products = (this.store.get('products') || []).filter((item) => Number(item.price) > 0
        && item.status !== 'borrador' && item.storefront?.available !== false);
      if (!products.length) return { created: 0 };
      const markets = settings.mission?.markets?.length ? settings.mission.markets : ['Argentina'];
      const publications = this.store.get('publications') || [];
      const created = [];
      const count = Math.max(1, Math.min(3, Number(settings.publishing?.postsPerCycle) || 2));
      for (let index = 0; index < count; index += 1) {
        const seed = `${Date.now()}:${index}:${publications.length}`;
        const product = pick(products, `${index}:${publications.length}`);
        const market = pick(markets, seed);
        const format = pick(FORMATS, seed).kind;
        const language = /brasil|portugal/i.test(market || '') ? 'pt'
          : /italia/i.test(market || '') ? 'it'
            : /chequia/i.test(market || '') ? 'cs'
              : /argentina|uruguay|chile|colombia|per[uú]|m[eé]xico|espa[nñ]a/i.test(market || '') ? 'es' : 'en';
        const copy = (await aiPost({ settings, product, brand: settings.brand, market, format, language }))
          || fallbackPost({ product, brand: settings.brand, market, format, language });
        const previous = publications.find((entry) => entry.text === copy.text);
        if (previous) continue;
        const post = {
          id: uid('pub'),
          title: copy.title,
          text: copy.text,
          format,
          language,
          market: market || '',
          productId: product.id,
          url: galapaProductUrl(product.storefront?.url) || GALAPA_CATALOG_URL,
          channels: [],
          at: nowISO(),
        };
        publications.unshift(post);
        created.push(post);
      }
      if (!created.length) return { created: 0 };

      for (const post of created) {
        if (settings.publishing?.telegram !== false) {
          const chatId = settings.publishing?.telegramChatId || settings.notify?.telegram?.channelId || settings.notify?.telegram?.chatId;
          if (settings.notify?.telegram?.token && chatId) {
            try {
              await sendTelegramText(settings, postText(post), { chatId });
              post.channels.push('telegram');
            } catch { /* el blog queda publicado igual */ }
          }
        }
        const mastodon = settings.publishing?.mastodon;
        if (mastodon?.token && mastodon?.instance) {
          try {
            const response = await fetch(`https://${mastodon.instance}/api/v1/statuses`, {
              method: 'POST',
              headers: {
                authorization: `Bearer ${mastodon.token}`,
                'content-type': 'application/json',
                'idempotency-key': post.id,
              },
              body: JSON.stringify({ status: post.text, language: post.language, visibility: 'public' }),
            });
            if (response.ok) {
              const data = await response.json();
              post.mastodonUrl = data.url || '';
              post.channels.push('mastodon');
            }
          } catch { /* canal opcional */ }
        }
        post.channels.push('blog');
      }
      await this.store.set('publications', publications.slice(0, MAX_POSTS));
      await this.store.activity('content', `Publicado automáticamente: ${created.length} pieza(s) en blog${created.some((p) => p.channels.includes('telegram')) ? ' + Telegram' : ''}.`, { count: created.length });
      this.notify?.refresh?.();
      return { created: created.length, posts: created };
    } finally {
      this.busy = false;
    }
  }
}

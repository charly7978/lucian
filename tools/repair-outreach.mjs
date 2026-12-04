/* Reparación de borradores sin envío.
 *
 * - Respalda `threads.json` antes de tocar nada.
 * - No envía correos ni toca `status:'enviado'`.
 * - Descarta borradores de spam obvio (casino/bet/biorender) y borradores
 *   sin mensaje real.
 * - Regenera borradores `source:'mision'`, `source:'propuesta Xalapa'` y
 *   `source:'respuesta Xalapa'` que tengan cuerpo basura (`Encaje:...`,
 *   `...`, placeholders, "Xalapa", sin salida) con `buildOutreachEmail`.
 *
 * Uso: node tools/repair-outreach.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildOutreachEmail, isGarbageOutreachBody } from '../lib/outreach-copy.mjs';
import { XALAPA_OUTREACH_SOURCE, XALAPA_REPLY_SOURCE } from '../lib/xalapa-pilot.mjs';
import { xalapaProducts } from '../lib/xalapa-sales.mjs';
import { normalizeEmail } from '../lib/email.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dataDir = process.env.LUCIAN_DATA_DIR || path.join(root, 'data');
const threadsPath = path.join(dataDir, 'threads.json');
const productsPath = path.join(dataDir, 'products.json');
const settingsPath = path.join(dataDir, 'settings.json');

const SENT = 'enviado';
const DISCARDED = 'descartado';
const SPAM = /(?:jugabet|biorender|casino|\bjugar\b|apuestas?|\bbet\b|betting|promo@ar\.jugabet)/i;

async function readJson(file, fallback) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return fallback; throw error; }
}

function isSpamThread(thread) {
  const email = String(thread.contact?.email || '');
  const domain = email.split('@').pop() || '';
  return SPAM.test(email) || SPAM.test(domain) || SPAM.test(String(thread.contact?.company || ''));
}

function productFor(thread, draft, products, sellable) {
  const id = draft.xalapaAuto?.productId || thread.productId || thread.xalapaRequest?.productId;
  const byId = id ? products.find((p) => p.id === id) : null;
  return byId || sellable.find((p) => p.id === id) || sellable[0] || null;
}

function kindFor(thread) {
  const type = String(thread.contact?.type || '').toLowerCase();
  if (/hotel|hosteria|posada|resort/.test(type)) return 'hotel';
  if (/mayorista|distribuid|profesional|iluminaci/.test(type)) return 'mayorista';
  if (/interior|arquitect|estudio|decorador/.test(type)) return 'estudio';
  return 'tienda';
}

const threads = await readJson(threadsPath, []);
const products = await readJson(productsPath, []);
const settings = await readJson(settingsPath, {});
const sellable = xalapaProducts(products);
const brand = settings.brand || {};

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupDir = path.join(dataDir, 'backups', `repair-outreach-${stamp}`);
await fs.mkdir(backupDir, { recursive: true });
await fs.copyFile(threadsPath, path.join(backupDir, 'threads.json'));

const stats = { scanned: 0, regenerated: 0, spamDiscarded: 0, garbageDiscarded: 0, untouched: 0 };

for (const thread of threads) {
  for (const draft of thread.drafts || []) {
    stats.scanned += 1;
    if (draft.status === SENT || draft.status === DISCARDED) { stats.untouched += 1; continue; }

    if (isSpamThread(thread)) {
      draft.status = DISCARDED;
      draft.reviewNote = 'Descartado: contacto de spam/no comprador (casino, bet, biorender u origen no comercial).';
      draft.repairedAt = new Date().toISOString();
      if (draft.xalapaAuto) delete draft.xalapaAuto;
      stats.spamDiscarded += 1;
      continue;
    }

    const source = draft.source;
    const relevant = source === 'mision' || source === XALAPA_OUTREACH_SOURCE || source === XALAPA_REPLY_SOURCE;
    const subject = String(draft.subject || '');
    const body = String(draft.body || '');
    const garbage = isGarbageOutreachBody({ subject, body });

    if (!garbage) { stats.untouched += 1; continue; }

    if (!relevant) {
      // Un borrador sin mensaje real fuera de los flujos conocidos no se inventa.
      draft.status = DISCARDED;
      draft.reviewNote = 'Descartado por reparación: el borrador no tenía un mensaje completo para enviar.';
      draft.repairedAt = new Date().toISOString();
      if (draft.xalapaAuto) delete draft.xalapaAuto;
      stats.garbageDiscarded += 1;
      continue;
    }

    const product = productFor(thread, draft, products, sellable);
    const copy = buildOutreachEmail({
      product,
      brand,
      kind: kindFor(thread),
      buyer: {
        company: thread.contact?.company || 'equipo',
        city: thread.contact?.city || 'Buenos Aires',
        country: thread.contact?.country || 'Argentina',
        type: thread.contact?.type || '',
      },
    });

    draft.subject = copy.subject;
    draft.body = copy.body;
    draft.status = 'listo';
    draft.copyOrigin = 'sistema-reparación';
    draft.repairedAt = new Date().toISOString();
    draft.reviewNote = 'Reparado automáticamente: el borrador anterior no tenía un mensaje completo. Revisá antes de enviar.';

    if (draft.xalapaAuto) {
      if (product) {
        draft.xalapaAuto.productId = product.id;
        draft.xalapaAuto.url = copy.url || draft.xalapaAuto.url;
      }
      if (source === XALAPA_OUTREACH_SOURCE) {
        draft.xalapaAuto.kind = 'outreach';
        draft.xalapaAuto.recipient = normalizeEmail(thread.contact?.email || draft.xalapaAuto.recipient);
      }
      // Un borrador antes inválido no puede quedar en estado terminal.
      if (['blocked', 'review', 'failed'].includes(draft.xalapaAuto.state)) draft.xalapaAuto.state = 'queued';
    }
    stats.regenerated += 1;
  }
}

await fs.writeFile(threadsPath, `${JSON.stringify(threads, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ backupDir, threadsPath, sellableProducts: sellable.length, ...stats }, null, 2));

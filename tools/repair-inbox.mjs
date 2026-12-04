/* Reparación de datos contaminados por el IMAP antiguo.
 *
 * Qué hace, en orden y con respaldo previo:
 *  1. Archiva los hilos "Respuesta entrante" que en realidad son newsletters,
 *     facturas, códigos de acceso o promociones: no tienen ningún saliente y
 *     no mencionan GALAPA ni una consulta comercial.
 *  2. Retira las supresiones que esos correos ajenos crearon por un
 *     "unsubscribe" de boletín. Nunca toca rebotes ni quejas reales.
 *  3. Borra la actividad asociada a los hilos archivados.
 *  4. Corrige el nombre de los prospectos Xalapa que salió de un título de
 *     página ("Contacto y cómo llegar", "bromeliahotel.com.ar", etc.) y
 *     regenera el texto de las propuestas que todavía no se enviaron.
 *
 * Uso:
 *   node tools/repair-inbox.mjs            # informe, no escribe
 *   node tools/repair-inbox.mjs --apply    # aplica y respalda
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOutreachEmail, auditOutreachEmail } from '../lib/outreach-copy.mjs';
import { normalizeDomain, nowISO } from '../lib/util.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = process.env.LUCIAN_DATA_DIR ? path.resolve(process.env.LUCIAN_DATA_DIR) : path.join(ROOT, 'data');
const APPLY = process.argv.includes('--apply');

const read = (name, fallback) => {
  const file = path.join(DATA_DIR, name);
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
};
const write = (name, value) => fs.writeFileSync(path.join(DATA_DIR, name), `${JSON.stringify(value, null, 2)}\n`);

const threads = read('threads.json', []);
const suppressions = read('suppressions.json', []);
const activity = read('activity.json', []);
const meta = read('meta.json', {});
const settings = read('settings.json', {});
const products = read('products.json', []);

const NAME_OVERRIDES = {
  'Bienvenidos - Ulises Recoleta Suites': 'Ulises Recoleta Suites',
  'Urban Suites Recoleta - Boutique Hotel': 'Urban Suites Recoleta',
  'Diseño de Interiores y Remodelación en Buenos Aires': 'BR Interiores',
  'Estudio Franchini - Interiorismo - Buenos Aires': 'Estudio Franchini',
  'Hotel en Palermo SOHO, Buenos Aires': 'Puro Baires',
  'Contacto y cómo llegar': 'Shoshana Hotel',
  'bromeliahotel.com.ar': 'Bromelia Hotel',
  'BA Sohotel Hotel booking': 'BA Sohotel',
  'TGLED · Distribuidora de Iluminación LED en Buenos Aires': 'TGLED',
  'Luz Interior': 'BM Iluminación',
  'Unistore Mayorista': 'Unistore',
  'Venta Mayorista de Luminarias': 'Premier Iluminación',
  'Hotel Clásico en Palermo. Web Oficial.': 'Hotel Clásico',
};

const OWN_ADDRESSES = new Set([settings.email?.smtpUser, settings.email?.replyTo,
  String(settings.email?.from || '').match(/<([^>]+)>/)?.[1],
].filter(Boolean).map((address) => String(address).toLowerCase().trim()));

const COMMERCIAL = /\b(?:galapa|l[aá]mparas?|luminarias?|iluminaci[oó]n|veladores?|colgantes?|apliques?)\b/i;
const INTENT = /\b(?:comprar|compra|precio|precios|cotizaci[oó]n|cotizar|presupuesto|mayorista|mayoristas|distribuidor|pedido|encargar|disponible|stock|env[ií]o|consulta)\b/i;
const BULK = /(?:unsubscribe|newsletter|bolet[ií]n|webinar|curso|capacitaci[oó]n|factura|recibo|orden de pago|c[oó]digo de inicio|pedido\s*#\d+|order\s*#\d+|jackpot|bono|black\s*friday|promo)/i;

function isFakeInbound(thread) {
  if (String(thread.source || '') !== 'Respuesta entrante') return false;
  // Una copia de nuestro propio envío que Gmail devuelve por IMAP no es una
  // respuesta del comprador.
  if (OWN_ADDRESSES.has(String(thread.contact?.email || '').toLowerCase().trim())) return true;
  if ((thread.messages || []).some((message) => message.direction === 'out')) return false;
  const text = (thread.messages || []).map((message) => `${message.subject || ''}\n${message.body || ''}`).join('\n');
  if (BULK.test(text)) return true;
  return !(COMMERCIAL.test(text) && INTENT.test(text));
}

function xalapaKind(thread) {
  const type = String(thread.contact?.type || '').toLowerCase();
  if (/hotel/.test(type)) return 'hotel';
  if (/interior|estudio/.test(type)) return 'estudio';
  if (/tienda|showroom/.test(type)) return 'tienda';
  return 'mayorista';
}

const fake = threads.filter(isFakeInbound);
const fakeIds = new Set(fake.map((thread) => thread.id));
const fakeEmails = new Set(fake.map((thread) => String(thread.contact?.email || '').toLowerCase()).filter(Boolean));

const falseSuppressions = suppressions.filter((item) => {
  const email = String(item.email || '').toLowerCase();
  if (!email || !fakeEmails.has(email)) return false;
  if (item.source !== 'imap') return false;
  return !/rebote|spam|queja/i.test(String(item.reason || ''));
});

const xalapa = threads.filter((thread) => /^Prospecci/i.test(String(thread.source || '')));
const renames = xalapa
  .map((thread) => ({ thread, from: String(thread.contact?.company || ''), to: NAME_OVERRIDES[String(thread.contact?.company || '')] }))
  .filter((item) => item.to && item.to !== item.from);

const metaRenames = [];
for (const [channel, result] of Object.entries(meta.xalapaProspects || {})) {
  for (const prospect of result?.prospects || []) {
    const to = NAME_OVERRIDES[prospect.name];
    if (to && to !== prospect.name) metaRenames.push({ channel, from: prospect.name, to });
  }
}

console.log(JSON.stringify({
  mode: APPLY ? 'apply' : 'dry-run',
  fakeThreads: fake.length,
  fakeEmails: fakeEmails.size,
  falseSuppressions: falseSuppressions.length,
  activityToRemove: activity.filter((entry) => fakeIds.has(entry?.meta?.threadId)).length,
  xalapaRenames: renames.map(({ thread, from, to }) => ({ id: thread.id, from, to })),
  metaRenames,
}, null, 2));

if (!APPLY) process.exit(0);

if (!fake.length && !falseSuppressions.length && !renames.length && !metaRenames.length) {
  console.log('Nada para reparar.');
  process.exit(0);
}

const backupDir = path.join(DATA_DIR, 'backups', `repair-${nowISO().replace(/[:.]/g, '-')}`);
fs.mkdirSync(backupDir, { recursive: true });
for (const name of ['threads.json', 'suppressions.json', 'activity.json', 'meta.json', 'archived-threads.json']) {
  const file = path.join(DATA_DIR, name);
  if (fs.existsSync(file)) fs.copyFileSync(file, path.join(backupDir, name));
}

if (fake.length) {
  const archived = read('archived-threads.json', []);
  const known = new Set(archived.map((thread) => thread.id));
  const at = nowISO();
  for (const thread of fake) {
    if (known.has(thread.id)) continue;
    archived.unshift({ ...thread, archivedAt: at, archiveReason: 'Correo ajeno al proceso de ventas (newsletter, factura o notificación).' });
  }
  write('archived-threads.json', archived);
  write('threads.json', threads.filter((thread) => !fakeIds.has(thread.id)));
}

if (falseSuppressions.length) {
  const ids = new Set(falseSuppressions.map((item) => item.id));
  write('suppressions.json', suppressions.filter((item) => !ids.has(item.id)));
}

if (fakeIds.size) {
  write('activity.json', activity.filter((entry) => !fakeIds.has(entry?.meta?.threadId)));
}

if (renames.length) {
  const at = nowISO();
  for (const { thread, to } of renames) {
    thread.contact = { ...(thread.contact || {}), company: to };
    thread.updatedAt = at;
    // Las propuestas que todavía no salieron se regeneran para que el saludo
    // use el nombre corregido. Los hilos ya enviados conservan su historia.
    if ((thread.messages || []).length) continue;
    const product = products.find((item) => item.id === thread.productId)
      || products.find((item) => item.storefront?.available && Number(item.price) > 0);
    if (!product) continue;
    for (const draft of thread.drafts || []) {
      if (draft.status !== 'listo' || draft.channel !== 'email') continue;
      const copy = buildOutreachEmail({
        product,
        kind: xalapaKind(thread),
        brand: settings.brand,
        buyer: { company: to, city: 'Buenos Aires', country: 'Argentina', type: thread.contact.type },
      });
      const audit = auditOutreachEmail({ subject: copy.subject, body: copy.body, buyer: { company: to }, product });
      if (!audit.ok) continue;
      draft.subject = copy.subject;
      draft.body = copy.body;
      draft.updatedAt = at;
    }
  }
  write('threads.json', threads.filter((thread) => !fakeIds.has(thread.id)));
}

if (metaRenames.length) {
  for (const [channel, result] of Object.entries(meta.xalapaProspects || {})) {
    for (const prospect of result?.prospects || []) {
      const to = NAME_OVERRIDES[prospect.name];
      if (to) prospect.name = to;
    }
  }
  write('meta.json', meta);
}

console.log(`Reparado. Respaldo en ${backupDir}`);

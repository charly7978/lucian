/* Regenera el texto de las propuestas Xalapa que todavía no salieron.
 *
 * Las descripciones de Tiendanube son texto de tienda ("Comprá online ... por
 * $60.500. Hacé tu pedido y pagalo online."). Copiarlas al correo duplicaba el
 * precio y rompía la puntuación. Después de corregir productBlurb y
 * formatMoney, este tool reescribe solo borradores en cola sin tocar los
 * mensajes ya enviados.
 *
 *   node tools/refresh-xalapa-copy.mjs          # informe
 *   node tools/refresh-xalapa-copy.mjs --apply  # aplica con respaldo
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOutreachEmail, auditOutreachEmail } from '../lib/outreach-copy.mjs';
import { nowISO } from '../lib/util.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = process.env.LUCIAN_DATA_DIR ? path.resolve(process.env.LUCIAN_DATA_DIR) : path.join(ROOT, 'data');
const APPLY = process.argv.includes('--apply');
const read = (name, fallback) => {
  const file = path.join(DATA_DIR, name);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback;
};

const threads = read('threads.json', []);
const settings = read('settings.json', {});
const products = read('products.json', []);
const targets = threads.filter((thread) => /^Prospecci/i.test(String(thread.source || ''))
  && !(thread.messages || []).length
  && (thread.drafts || []).some((draft) => draft.status === 'listo' && draft.channel === 'email'));

const changes = [];
for (const thread of targets) {
  const product = products.find((item) => item.id === thread.productId)
    || products.find((item) => item.storefront?.available && Number(item.price) > 0);
  if (!product) continue;
  const buyer = {
    company: thread.contact?.company || 'equipo',
    city: thread.contact?.city || 'Buenos Aires',
    country: thread.contact?.country || 'Argentina',
    type: thread.contact?.type,
  };
  const copy = buildOutreachEmail({ product, buyer, brand: settings.brand, kind: thread.contact?.type });
  const audit = auditOutreachEmail({ subject: copy.subject, body: copy.body, buyer, product });
  if (!audit.ok) continue;
  for (const draft of thread.drafts || []) {
    if (draft.status !== 'listo' || draft.channel !== 'email') continue;
    if (draft.subject === copy.subject && draft.body === copy.body) continue;
    changes.push({
      id: thread.id,
      draftId: draft.id,
      company: buyer.company,
      before: String(draft.body || '').split('\n').find((line) => line.startsWith('Como referencia')) || '',
      after: copy.body.split('\n').find((line) => line.startsWith('Como referencia')) || '',
      draft,
      copy,
    });
  }
}

console.log(JSON.stringify({ mode: APPLY ? 'apply' : 'dry-run', counted: targets.length, changes: changes.length, preview: changes.slice(0, 2).map(({ company, before, after }) => ({ company, before, after })) }, null, 2));
if (!APPLY || !changes.length) process.exit(0);

const backupDir = path.join(DATA_DIR, 'backups', `copy-${nowISO().replace(/[:.]/g, '-')}`);
fs.mkdirSync(backupDir, { recursive: true });
fs.copyFileSync(path.join(DATA_DIR, 'threads.json'), path.join(backupDir, 'threads.json'));
const at = nowISO();
for (const { draft, copy } of changes) {
  draft.subject = copy.subject;
  draft.body = copy.body;
  draft.updatedAt = at;
}
fs.writeFileSync(path.join(DATA_DIR, 'threads.json'), `${JSON.stringify(threads, null, 2)}\n`);
console.log(`Actualizados ${changes.length} borradores. Respaldo en ${backupDir}`);

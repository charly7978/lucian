import assert from 'node:assert/strict';
import { writeOutreach } from '../lib/ai-outreach.mjs';

const settings = { ai: { provider: 'openai', apiKey: '' }, brand: { name: 'GALAPA', city: 'Santos Lugares' } };
const product = { id: 'p1', name: 'Siri - Lámpara de techo', price: 60500, storefront: { url: 'https://galapa.com.ar/productos/siri-lampara-de-techo-by7n9/' } };
const copy = await writeOutreach({
  settings,
  product,
  brand: settings.brand,
  kind: 'hotel',
  buyer: { company: 'Hotel Bromelia', city: 'Buenos Aires', country: 'Argentina', type: 'hotel' },
  evidence: 'Hotel boutique en Palermo',
});
assert.match(copy.subject, /GALAPA|Bromelia/);
assert.match(copy.body, /Lucian/);
assert.doesNotMatch(copy.body, /Soy Carlos|Carlos Ameghino/i);
assert.match(copy.body, /galapa\.com\.ar/);
assert.match(copy.body, /Bromelia/);
console.log('OK redacción: voz de marca, sin personificación del dueño y con datos del comprador.');

assert.equal(copy.origin, 'template');
assert.equal(copy.reviewRequired, true);

import { buildOutreachEmail, auditOutreachEmail } from './lib/outreach-copy.mjs';
const product = { id: 'p1', name: 'AWASA - Velador', price: 36000, currency: 'ARS', storefront: { url: 'https://galapa.com.ar/productos/awasa-velador/' }, description: 'Velador moderno y ecológico. Impreso en 3D.' };
for (const buyer of [
  { company: 'Hotel Clásico', country: 'Argentina', type: 'hotel', city: 'Buenos Aires' },
  { company: 'Loja Luz', country: 'Brasil', type: 'tienda', city: 'São Paulo' },
  { company: 'Studio Milano', country: 'Italia', type: 'estudio', city: 'Milano' },
  { company: 'Ateliér Praha', country: 'Chequia', type: 'estudio', city: 'Praha' },
  { company: 'Bright Shop', country: 'Estados Unidos', type: 'tienda', language: 'en' },
]) {
  const copy = buildOutreachEmail({ product, buyer, brand: {} });
  const audit = auditOutreachEmail({ subject: copy.subject, body: copy.body, buyer, product });
  console.log(JSON.stringify({ company: buyer.company, language: copy.language, angle: copy.angle, subject: copy.subject, chars: copy.body.length, ok: audit.ok, problems: audit.problems, first: copy.body.slice(0, 130) }));
}

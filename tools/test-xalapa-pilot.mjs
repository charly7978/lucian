import assert from 'node:assert/strict';
import { parseRawEmail } from '../lib/imap.mjs';
import { allowsXalapaAutoMail, classifyXalapaInquiry, makeXalapaReply, repliesToThread, xalapaSalesSummary } from '../lib/xalapa-pilot.mjs';
import { cleanProspectName } from '../lib/xalapa-sales.mjs';
import { formatMoney, isPublishedBusinessAddress, languageForBuyer, productBlurb } from '../lib/outreach-copy.mjs';
import { syncGalapaOrders } from '../lib/galapa-orders.mjs';
import { Notifier } from '../lib/notify.mjs';

const email = 'compras@tienda.test';
const products = [
  { id: 'l-1', name: 'AWASA - Velador', status: 'listo', price: 20, code: 'AW-01', storefront: { url: 'https://galapa.com.ar/productos/awasa/', available: true } },
  { id: 'l-2', name: 'AWASA - Pie', status: 'listo', price: 30, code: 'AW-02', storefront: { url: 'https://galapa.com.ar/productos/awasa-pie/', available: true } },
];
const reference = 'offer@galapa.com.ar';
const thread = { contact: { email }, productId: 'l-1', stage: 'contactado', messages: [{ direction: 'out', messageId: '<'+reference+'>' }] };
const raw = [
  'From: Compras <'+email+'>', 'To: ventas@galapa.com.ar', 'Subject: Consulta',
  'Message-ID: <request@tienda.test>', 'In-Reply-To: <'+reference+'>',
  'Authentication-Results: mx.google.com; dmarc=pass (p=NONE) header.from=tienda.test',
].join('\r\n');
const inbound = parseRawEmail(raw+'\r\n\r\nSí, quiero comprar AWASA - Velador.');
const classify = (input, t = thread) => classifyXalapaInquiry({ thread: t, inbound: input, email, products });
assert.equal(inbound.replyAllowed, true);
assert.equal(repliesToThread(thread, inbound), true);
assert.equal(classify(inbound).link, products[0].storefront.url);
assert.equal(classify({ ...inbound, text: 'Sí, me interesa' }).link, products[0].storefront.url);
assert.equal(classify({ ...inbound, text: 'Quiero comprar AWASA' }).kind, 'model');
assert.equal(classify({ ...inbound, text: 'Cotización para 20 unidades de AWASA - Pie' }).quantity, 20);
assert.equal(classify({ ...inbound, text: 'No necesito cotización de AWASA - Pie' }), null);
assert.equal(classify({ ...inbound, text: 'Gracias\n> Quiero comprar AWASA - Velador' }), null);
assert.equal(classify(parseRawEmail(raw.replace('dmarc=pass', 'dmarc=fail')+'\r\n\r\nQuiero comprar AWASA - Pie')), null);
assert.equal(classify(parseRawEmail(raw+'\r\nAuto-Submitted: auto-replied\r\n\r\nQuiero comprar AWASA - Pie')), null);
assert.equal(classify({ ...inbound, text: 'Quiero comprar una lámpara' }, { ...thread, messages: [] }), null);
assert.equal(classify({ ...inbound, text: 'Quiero comprar https://galapa.com.ar/productos/awasa-pie/' }).product.id, 'l-2');
const msg = { id:'i-1', subject:'Consulta', direction:'in', xalapaRequest:true };
thread.messages.push(msg);
const draft = makeXalapaReply({ inquiry: classify(inbound), inbound, message: msg, email });
assert.match(draft.body, /https:\/\/galapa\.com\.ar\/productos\/awasa\//);
assert.equal(allowsXalapaAutoMail(thread, draft, products), true);
assert.equal(allowsXalapaAutoMail(thread, draft, []), false);
assert.equal(allowsXalapaAutoMail({ ...thread, contact:{ email:'otro@tienda.test' } }, draft, products), false);
assert.equal(allowsXalapaAutoMail({ ...thread, messages:[...thread.messages, { id:'i-2',direction:'in',xalapaRecipientVerified:true }] }, draft, products), false);
assert.equal(allowsXalapaAutoMail({ ...thread, messages:[...thread.messages, { id:'i-2',direction:'in' }] }, draft, products), true);
const cold = { ...draft, source:'propuesta Xalapa', xalapaAuto:{kind:'outreach',recipient:email,productId:'l-1'} };
assert.equal(allowsXalapaAutoMail({ ...thread, messages:[] }, cold, products), false);
const authorized = { ...thread, messages:[], contact:{email,permission:{status:'opted_in', evidence:'Formulario del comprador', capturedAt:new Date().toISOString()}} };
assert.equal(allowsXalapaAutoMail(authorized,cold,products),true);
assert.equal(xalapaSalesSummary([{ ...thread, messages:[{status:'enviado',direction:'out',xalapaKind:'checkout'}] }]).checkout,0);

// Seguimiento de la propuesta Xalapa: solo tras el primer envío, sin respuesta
// y con el mismo permiso verificado del primer toque.
const followupThread = {
  ...thread,
  stage: 'contactado',
  contact: { email, website: 'https://tienda.test/' },
  verification: { webUrl: 'https://tienda.test/', emailEstado: 'publico', emailFuente: 'https://tienda.test/contacto' },
  messages: [{ direction: 'out', status: 'enviado', xalapaKind: 'outreach', messageId: '<offer@galapa.com.ar>' }],
};
const followupDraft = {
  source: 'seguimiento', status: 'listo', subject: 'Re: AWASA', body: 'Hola de nuevo.',
  xalapaAuto: { kind: 'followup', step: 2, recipient: email, productId: 'l-1' },
};
assert.equal(allowsXalapaAutoMail(followupThread, followupDraft, products), false);
assert.equal(allowsXalapaAutoMail(followupThread, followupDraft, products, { coldOutreach: true }), true);
assert.equal(allowsXalapaAutoMail({ ...followupThread, stage: 'respondio' }, followupDraft, products, { coldOutreach: true }), false);
assert.equal(allowsXalapaAutoMail({ ...followupThread, messages: [...followupThread.messages, { direction: 'in' }] }, followupDraft, products, { coldOutreach: true }), false);
const panaThread = { ...followupThread, contact: { email: 'pana@tienda.test', website: 'https://tienda.test/' } };
const panaDraft = { ...followupDraft, xalapaAuto: { ...followupDraft.xalapaAuto, recipient: 'pana@tienda.test' } };
assert.equal(allowsXalapaAutoMail(panaThread, panaDraft, products, { coldOutreach: true }), true, 'una casilla publicada con nombre propio también es comercial');

// Dirección publicada: la evidencia es el sitio, no que el local-part sea "info".
const hotelContact = { email: 'pana@thegluhotel.com', website: 'https://thegluhotel.com/' };
const hotelVerification = { webUrl: 'https://thegluhotel.com/', emailEstado: 'publico', emailFuente: 'https://thegluhotel.com/contacto' };
assert.equal(isPublishedBusinessAddress(hotelContact, hotelVerification), true);
assert.equal(isPublishedBusinessAddress({ ...hotelContact, email: 'noreply@thegluhotel.com' }, hotelVerification), false);
assert.equal(isPublishedBusinessAddress({ ...hotelContact, email: 'pana@gmail.com' }, hotelVerification), false);
assert.equal(isPublishedBusinessAddress({ ...hotelContact, email: 'pana@otro.test' }, hotelVerification), false);

// Mercado global: sin país conocido el texto va en inglés, no en español.
assert.equal(languageForBuyer({ country: 'Alemania' }), 'en');
assert.equal(languageForBuyer({ country: 'Brasil' }), 'pt');
assert.equal(languageForBuyer({ country: 'Italia' }), 'it');
assert.equal(languageForBuyer({ country: 'México' }), 'es');

// Nombres de prospecto: nunca el título de la página ni el dominio.
assert.equal(cleanProspectName({ siteTitle: 'Contacto y cómo llegar | Bromelia', searchTitle: 'Bromelia Hotel', domain: 'bromeliahotel.com.ar' }), 'Bromelia');
assert.equal(cleanProspectName({ siteTitle: 'Venta Mayorista de Luminarias', searchTitle: '', domain: 'luminarias.com.ar' }), 'Luminarias');
assert.equal(cleanProspectName({ siteTitle: 'The Glu Boutique Hotel Palermo | Luxury Hotel', searchTitle: '', domain: 'thegluhotel.com' }), 'The Glu');

// La descripción de la tienda no se copia al correo: solo datos de producto.
assert.equal(productBlurb({ description: 'Comprá online Siri - Lámpara de techo por $60.500,00. Hacé tu pedido y pagalo online.' }), 'Una pieza de diseño GALAPA, impresa en 3D y armada a mano en Argentina; la ficha incluye fotos, medidas y opciones de terminación.');
assert.match(productBlurb({ description: 'CARACTERÍSTICAS Velador moderno y ecológico. Fabricado en PLA (Polímero Vegetal Eco-Amigable). Alto: 35 cm.' }), /Velador moderno y ecológico\. Fabricado en PLA/);
assert.equal(formatMoney(60500, 'ARS'), '$60.500');

const now = Date.parse('2026-11-26T12:00:00Z');
const checked = new Date(now).toISOString();
const config = { storeId:'123', token:'test' };
const shop = { id:123, domains:['galapa.com.ar'] };
const order = { id:1, number:10, status:'closed', payment_status:'paid', created_at:checked, paid_at:checked, products:[{name:'Awasa - Velador'}] };
const fetcher = async (url, opts) => {
  assert.equal(opts.headers.Authentication,'bearer test');
  return Response.json(url.endsWith('/store') ? shop : [order,{...order,id:2,products:[{name:'Otro producto'}]}]);
};
const options={config,products,fetcher,now};
const result = await syncGalapaOrders(options);
assert.equal(result.orders.length,1);
assert.equal(result.orders[0].payment,'paid');
const refunded = await syncGalapaOrders({...options,previous:result.orders,checkedAt:checked,fetcher:async url => Response.json(url.endsWith('/store') ? shop : [{...order,payment_status:'refunded'}])});
assert.equal(refunded.orders[0].payment,'refunded');
await assert.rejects(syncGalapaOrders({...options,fetcher:async () => Response.json({...shop,domains:['otra.test']})}),/galapa.com.ar/);

let hunt = '';
const meta = { telegramSessions: {} };
const notifier = new Notifier({ store: {
  settings: () => ({sales:{xalapaAuto:true},notify:{telegram:{chatId:'owner'}}}),
  get: (key) => meta[key],
  set: async (key,value) => {meta[key]=value;},
}, actions: {startXalapaSearch: async (target) => {hunt=target;},xalapaStatusText: () => 'Enlaces y pedidos registrados'} });
assert.match(await notifier.handleOwnerText('/cazar hoteles','telegram','owner'),/en marcha/);
assert.equal(hunt,'hoteles');
assert.equal(await notifier.handleOwnerText('/ventas','telegram','owner'),'Enlaces y pedidos registrados');
assert.equal(await notifier.handleOwnerText('/cazar','telegram','otro'),'');
assert.equal(hunt,'hoteles');
console.log('OK: confianza Gmail, modelo correcto, guardas de envío, pedidos pagados/reembolsados y comandos de Telegram.');

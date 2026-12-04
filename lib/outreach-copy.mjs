import { galapaProductUrl, GALAPA_CATALOG_URL } from './galapa-catalog.mjs';
import { normalizeDomain } from './email.mjs';

/* ─────────────────────────────────────────────────────────────
   Redacción de propuestas comerciales.

   El modelo de lenguaje sirve para investigar y para proponer ángulos,
   pero no es confiable para el texto final: a veces devuelve una nota
   interna ("Encaje: ...") o un mensaje de 30 caracteres. Un correo frío
   incompleto quema el dominio y al comprador.

   Este módulo arma una propuesta completa con datos verificados (producto,
   precio, enlace de compra, ciudad y tipo de comprador) y audita cualquier
   texto antes de que pueda salir. Si el texto del modelo no pasa la
   auditoría, se reemplaza por esta versión determinista.
   ───────────────────────────────────────────────────────────── */

const FALLBACK_BRAND = {
  name: 'GALAPA',
  maker: 'Carlos Ameghino',
  tagline: 'Lámparas de diseño',
  city: 'Santos Lugares',
  country: 'Argentina',
  address: 'Dante 3809, Santos Lugares, Buenos Aires',
  website: 'https://galapa.com.ar',
  email: 'galapa.eshop@gmail.com',
  phone: '+54 9 11 2489-8157',
  currency: 'ARS',
};

const FREE_MAIL = /(?:^|\.)(?:gmail|hotmail|outlook|live|yahoo|icloud|aol|protonmail|gmx|mail|yandex)\./i;
const ROLE_MAIL = /^(?:info|informes|contacto|contact|hola|hello|ventas|sales|comercial|compras|compra|buyer|buying|purchasing|reservas|reserva|recepcion|reception|eventos|admin|administracion|oficina|office|estudio|studio|proyectos|proyecto|arquitectura|diseno|showroom|pedidos|consultas|atencion|clientes|mayoristas|mayorista|distribucion|export|import|proveedores|gerencia|direccion|management|marketing|mail|correo|email|general)(?:[._-][a-z0-9]+)?$/i;
const BAD_MAIL = /^(?:noreply|no-reply|donotreply|do-not-reply|privacy|legal|jobs|careers|rrhh|prensa|press|abuse|postmaster|webmaster|soporte|support|ayuda|help|billing|facturacion|cobros|unsubscribe|baja|mailer-daemon)(?:[._-][a-z0-9]+)?$/i;

export function formatMoney(value, currency = 'ARS') {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return '';
  try {
    const formatted = new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: String(currency || 'ARS').toUpperCase(),
      maximumFractionDigits: 0,
    }).format(amount);
    // Intl inserta un espacio no separable después del símbolo. En un correo
    // frío ese espacio se ve como un error de digitación ("$ 60.500").
    return formatted.replace(/ /g, '').replace(/([$€£])\s+/, '$1');
  } catch {
    return `$${Math.round(amount).toLocaleString('es-AR')}`;
  }
}

const STOREFRONT_NOISE = /(?:compr[aá]\s+online|compr[aá]\s+ahora|hac[eé]\s+tu\s+pedido|pagalo\s+online|pagu[eé]lo\s+online|agregar\s+al\s+carrito|a[nñ]adir\s+al\s+carrito|precio\s+de\s+lista|precio\s+de\s+tabela|env[ií]o\s+gratis|ver\s+m[aá]s|destacado|agotado|c[oó]digo\s+de\s+producto|SKU)/i;

function cleanSentence(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .replace(/^(?:caracter[ií]sticas|descripci[oó]n|detalles)\s*[:\-–]?\s*/i, '')
    .trim();
}

export function productBlurb(product) {
  const raw = cleanSentence(product?.description || product?.shortDescription || '');
  const fallback = 'Una pieza de diseño GALAPA, impresa en 3D y armada a mano en Argentina; la ficha incluye fotos, medidas y opciones de terminación.';
  if (!raw) return fallback;
  /* La descripción de Tiendanube suele ser solo texto de tienda
     ("Comprá online X por $60.500. Hacé tu pedido y pagalo online."). Copiarla
     al correo duplica el precio, rompe la puntuación y delata una plantilla. */
  const sentences = (raw.match(/[^.!?]+[.!?]+/g) || [raw])
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 12 && !STOREFRONT_NOISE.test(sentence));
  let text = '';
  for (const sentence of sentences) {
    const next = `${text} ${sentence}`.trim();
    if (next.length > 220) break;
    text = next;
  }
  text = text.slice(0, 240).trim();
  if (!text) return fallback;
  if (!/[.!?]$/.test(text)) text += '.';
  return text;
}

export function outreachKind(type) {
  const value = String(type || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/hotel|hosteria|posada|resort|apart/.test(value)) return 'hotel';
  if (/mayorista|distribuid|importador|wholesale|iluminacion profesional/.test(value)) return 'mayorista';
  if (/interior|arquitect|estudio|decorador|designer|galeria/.test(value)) return 'estudio';
  return 'tienda';
}

const COPY = {
  es: {
    hi: (c) => `Hola, equipo de ${c}:`,
    intro: (brand) => `Soy ${brand.maker || 'Carlos Ameghino'}, de ${brand.name}. Diseñamos y fabricamos lámparas de diseño en Argentina; las piezas se imprimen en 3D y se arman a mano en nuestro taller de ${brand.city || 'Santos Lugares'}.`,
    reasons: {
      hotel: [(w) => `porque su hotel trabaja la ambientación de habitaciones y áreas comunes${w}`, (w) => `porque están renovando espacios y la iluminación define la experiencia de sus huéspedes${w}`, (w) => `porque buscan piezas con identidad para sus suites${w}`],
      mayorista: [(w) => `porque distribuyen iluminación y suman marcas de diseño a su catálogo${w}`, (w) => `porque tienen una línea de proyectos y necesitan productos con ficha y stock claro${w}`, (w) => `porque sus clientes piden piezas de autor y quieren diferenciarse${w}`],
      estudio: [(w) => `porque desarrollan proyectos de interiorismo y arquitectura${w}`, (w) => `porque trabajan con clientes que valoran el diseño y la terminación${w}`, (w) => `porque especifican iluminación y necesitan alternativas con medida y ficha técnica${w}`],
      tienda: [(w) => `porque tienen una tienda de iluminación y diseño${w}`, (w) => `porque su selección apuesta a piezas con identidad${w}`, (w) => `porque buscan productos con buena relación entre diseño y precio${w}`],
    },
    ref: (n, b, p) => `Como referencia, les dejo ${n}: ${b}${p ? ` Precio de lista: ${p}.` : ''}`,
    link: 'Ficha con fotos, medidas y compra online:',
    ctas: {
      hotel: ['Si les interesa, puedo preparar una cotización por cantidad para habitaciones o áreas comunes, con muestras de terminación.', 'Si me dicen cuántas piezas necesitan, les paso un precio por proyecto y los tiempos de fabricación.', 'Si quieren, les envío tres modelos con ficha técnica para que elijan el que mejor va con su estilo.'],
      mayorista: ['Si les interesa sumar la línea, les paso la lista mayorista, los mínimos por modelo y el catálogo completo.', 'Si me dicen el volumen que manejan, les armo una tabla de precios por escala y condiciones de reposición.', 'Si prefieren probar primero, les paso un surtido inicial con los modelos de mayor rotación.'],
      estudio: ['Si les sirve para un proyecto, les paso fichas técnicas, medidas y opciones de terminación a medida.', 'Si me pasan el tipo de proyecto, les sugiero dos o tres piezas y les acerco el render con la luz aplicada.', 'Si trabajan con presupuesto cerrado, les paso alternativas por rango de precio sin perder la terminación.'],
      tienda: ['Si les interesa sumar la línea, les paso precios mayoristas y el catálogo con las fichas técnicas.', 'Si me dicen qué precio manejan, les armo un surtido que entre en ese rango y rote rápido.', 'Si quieren ver cómo se vende, les paso las fotos y el texto listos para publicar en su tienda.'],
    },
    call: '¿Les parece si coordinamos una llamada breve esta semana?',
    bye: 'Saludos,',
    optout: 'Si preferís no recibir más mensajes, respondé BAJA y no vuelvo a escribirte.',
    subjects: {
      hotel: (c) => `Iluminación de diseño GALAPA para ${c}`,
      mayorista: (c) => `GALAPA × ${c}: lámparas para su catálogo`,
      estudio: (c) => `Lámparas GALAPA para proyectos de ${c}`,
      tienda: (c, n) => `${n} de GALAPA para ${c}`,
    },
  },
  pt: {
    hi: (c) => `Olá, equipe de ${c}:`,
    intro: (brand) => `Sou ${brand.maker || 'Carlos Ameghino'}, da GALAPA. Projetamos e fabricamos luminárias de design na Argentina; as peças são impressas em 3D e montadas à mão em nosso ateliê em ${brand.city || 'Santos Lugares'}.`,
    reasons: {
      hotel: [(w) => `porque o hotel trabalha a ambientação dos quartos e áreas comuns${w}`, (w) => `porque estão reformando espaços e a iluminação define a experiência dos hóspedes${w}`, (w) => `porque buscam peças com identidade para as suítes${w}`],
      mayorista: [(w) => `porque distribuem iluminação e agregam marcas de design ao catálogo${w}`, (w) => `porque atendem projetos e precisam de produtos com ficha e estoque claro${w}`, (w) => `porque seus clientes pedem peças autorais e querem se diferenciar${w}`],
      estudio: [(w) => `porque desenvolvem projetos de interiores e arquitetura${w}`, (w) => `porque trabalham com clientes que valorizam design e acabamento${w}`, (w) => `porque especificam iluminação e precisam de alternativas com medida e ficha técnica${w}`],
      tienda: [(w) => `porque têm uma loja de iluminação e design${w}`, (w) => `porque sua seleção aposta em peças com identidade${w}`, (w) => `porque buscam produtos com boa relação entre design e preço${w}`],
    },
    ref: (n, b, p) => `Como referência, segue ${n}: ${b}${p ? ` Preço de tabela: ${p}.` : ''}`,
    link: 'Ficha com fotos, medidas e compra online:',
    ctas: {
      hotel: ['Se quiseres, preparo um orçamento por quantidade para quartos e áreas comuns, com amostras de acabamento.', 'Se me disserem quantas peças precisam, envio um preço por projeto e os prazos de fabricação.', 'Posso enviar três modelos com ficha técnica para escolherem o que melhor combina com o estilo do hotel.'],
      mayorista: ['Se quiserem agregar a linha, envio a tabela de atacado, os mínimos por modelo e o catálogo completo.', 'Se me disserem o volume, monto uma tabela de preços por escala e condições de reposição.', 'Se preferirem testar primeiro, envio um sortido inicial com os modelos de maior giro.'],
      estudio: ['Se servir para um projeto, envio fichas técnicas, medidas e opções de acabamento sob medida.', 'Se me passarem o tipo de projeto, sugiro duas ou três peças e envio o render com a luz aplicada.', 'Se trabalharem com orçamento fechado, envio alternativas por faixa de preço sem perder o acabamento.'],
      tienda: ['Se quiserem agregar a linha, envio preços de atacado e o catálogo com as fichas técnicas.', 'Se me disserem a faixa de preço, monto um sortido que caiba nela e gire rápido.', 'Se quiserem ver como vende, envio as fotos e o texto prontos para publicar na loja.'],
    },
    call: 'Podemos agendar uma chamada breve esta semana?',
    bye: 'Abraços,',
    optout: 'Se preferirem não receber mais mensagens, respondam BAJA e não escrevo novamente.',
    subjects: {
      hotel: (c) => `Iluminação de design GALAPA para ${c}`,
      mayorista: (c) => `GALAPA × ${c}: luminárias para seu catálogo`,
      estudio: (c) => `Luminárias GALAPA para projetos de ${c}`,
      tienda: (c, n) => `${n} da GALAPA para ${c}`,
    },
  },
  en: {
    hi: (c) => `Hello, ${c} team:`,
    intro: (brand) => `I am ${brand.maker || 'Carlos Ameghino'} from ${brand.name}. We design and manufacture designer lamps in Argentina; each piece is 3D printed and hand assembled in our workshop in ${brand.city || 'Santos Lugares'}.`,
    reasons: {
      hotel: [(w) => `because your hotel works on room and common-area ambience${w}`, (w) => `because you are refreshing spaces and lighting defines the guest experience${w}`, (w) => `because you are looking for pieces with identity for your suites${w}`],
      mayorista: [(w) => `because you distribute lighting and add design brands to your catalogue${w}`, (w) => `because you serve projects and need products with clear specs and stock${w}`, (w) => `because your clients ask for designer pieces and you want to stand out${w}`],
      estudio: [(w) => `because you develop interior design and architecture projects${w}`, (w) => `because you work with clients who value design and finish${w}`, (w) => `because you specify lighting and need options with dimensions and spec sheets${w}`],
      tienda: [(w) => `because you run a lighting and design store${w}`, (w) => `because your selection favours pieces with identity${w}`, (w) => `because you look for products with a good design-to-price ratio${w}`],
    },
    ref: (n, b, p) => `As a reference, here is ${n}: ${b}${p ? ` List price: ${p}.` : ''}`,
    link: 'Spec sheet with photos, dimensions and online purchase:',
    ctas: {
      hotel: ['If useful, I can prepare a quantity quote for rooms or common areas with finish samples.', 'Tell me how many pieces you need and I will send a project price and lead times.', 'I can send three models with spec sheets so you can choose the one that fits your style.'],
      mayorista: ['If you want to carry the line, I will send the wholesale list, minimums per model and the full catalogue.', 'Tell me your volume and I will build a tiered price sheet and replenishment terms.', 'If you prefer to test first, I will send an initial mix of the fastest-moving models.'],
      estudio: ['If it helps with a project, I will send spec sheets, dimensions and custom finish options.', 'Send me the project type and I will suggest two or three pieces with a lighting mock-up.', 'If you work to a fixed budget, I will send alternatives by price range without losing the finish.'],
      tienda: ['If you want to carry the line, I will send wholesale prices and the catalogue with spec sheets.', 'Tell me your price range and I will build a mix that fits it and turns quickly.', 'If you want to see how it sells, I will send photos and copy ready to publish in your store.'],
    },
    call: 'Could we schedule a short call this week?',
    bye: 'Best regards,',
    optout: 'If you prefer not to receive further messages, reply BAJA and I will not write again.',
    subjects: {
      hotel: (c) => `GALAPA designer lighting for ${c}`,
      mayorista: (c) => `GALAPA × ${c}: lamps for your catalogue`,
      estudio: (c) => `GALAPA lamps for ${c} projects`,
      tienda: (c, n) => `${n} by GALAPA for ${c}`,
    },
  },
  it: {
    hi: (c) => `Gentile team di ${c}:`,
    intro: (brand) => `Sono ${brand.maker || 'Carlos Ameghino'} di GALAPA. Progettiamo e produciamo lampade di design in Argentina; ogni pezzo è stampato in 3D e assemblato a mano nel nostro laboratorio a ${brand.city || 'Santos Lugares'}.`,
    reasons: {
      hotel: [(w) => `perché il vostro hotel cura l'atmosfera delle camere e delle aree comuni${w}`, (w) => `perché state rinnovando gli spazi e la luce definisce l'esperienza degli ospiti${w}`, (w) => `perché cercate pezzi con identità per le vostre suite${w}`],
      mayorista: [(w) => `perché distribuite illuminazione e aggiungete marchi di design al catalogo${w}`, (w) => `perché seguite progetti e cercate prodotti con schede e disponibilità chiare${w}`, (w) => `perché i vostri clienti chiedono pezzi d'autore e volete distinguervi${w}`],
      studio: [(w) => `perché sviluppate progetti di interior design e architettura${w}`, (w) => `perché lavorate con clienti che valorizzano design e finiture${w}`, (w) => `perché specificate l'illuminazione e cercate alternative con misure e schede tecniche${w}`],
      negozio: [(w) => `perché avete un negozio di illuminazione e design${w}`, (w) => `perché la vostra selezione punta su pezzi con identità${w}`, (w) => `perché cercate prodotti con un buon rapporto design-prezzo${w}`],
    },
    ref: (n, b, p) => `Come riferimento, vi propongo ${n}: ${b}${p ? ` Prezzo di listino: ${p}.` : ''}`,
    link: 'Scheda con foto, misure e acquisto online:',
    ctas: {
      hotel: ['Se interessati, posso preparare un preventivo per quantità su camere e aree comuni, con campioni di finitura.', 'Ditemi quanti pezzi vi servono e vi invio un prezzo per progetto e i tempi di produzione.', 'Posso inviarvi tre modelli con scheda tecnica per scegliere quello più adatto allo stile.'],
      mayorista: ["Se volete aggiungere la linea, vi invio il listino all'ingrosso, i minimi per modello e il catalogo completo.", 'Ditemi i vostri volumi e vi preparo una tabella prezzi per fascia e condizioni di riordino.', 'Se preferite provare prima, vi invio un assortimento iniziale dei modelli più venduti.'],
      studio: ['Se utile per un progetto, vi invio schede tecniche, misure e finiture su misura.', 'Mandatemi il tipo di progetto e vi propongo due o tre pezzi con una simulazione della luce.', 'Se lavorate con un budget fisso, vi propongo alternative per fascia di prezzo senza perdere la finitura.'],
      negozio: ["Se volete aggiungere la linea, vi invio i prezzi all\u2019ingrosso e il catalogo con le schede tecniche.", 'Ditemi la vostra fascia di prezzo e vi preparo un assortimento che vi giri rapidamente.', 'Se volete vedere come vende, vi invio foto e testo pronti da pubblicare nel negozio.'],
    },
    call: 'Possiamo fissare una breve chiamata questa settimana?',
    bye: 'Cordiali saluti,',
    optout: 'Se preferite non ricevere altri messaggi, rispondete BAJA e non vi scriverò più.',
    subjects: {
      hotel: (c) => `Illuminazione di design GALAPA per ${c}`,
      mayorista: (c) => `GALAPA × ${c}: lampade per il vostro catalogo`,
      studio: (c) => `Lampade GALAPA per progetti di ${c}`,
      negozio: (c, n) => `${n} di GALAPA per ${c}`,
    },
  },
  cs: {
    hi: (c) => `Dobrý den, tým ${c}:`,
    intro: (brand) => `Jsem ${brand.maker || 'Carlos Ameghino'} z GALAPY. Navrhujeme a vyrábíme designové lampy v Argentině; každý kus se tiskne na 3D tiskárně a ručně se skládá v naší dílně v ${brand.city || 'Santos Lugares'}.`,
    reasons: {
      hotel: [(w) => `protože váš hotel pracuje s atmosférou pokojů a společných prostor${w}`, (w) => `protože obnovujete prostory a osvětlení určuje zážitek hostů${w}`, (w) => `protože hledáte kusy s identitou pro vaše apartmány${w}`],
      mayorista: [(w) => `protože distribuujete osvětlení a přidáváte designové značky do svého katalogu${w}`, (w) => `protože obsluhujete projekty a potřebujete produkty s jasnými podklady a skladovou zásobou${w}`, (w) => `protože vaši zákazníci žádají autorské kusy a chcete se odlišit${w}`],
      studio: [(w) => `protože realizujete projekty interiérů a architektury${w}`, (w) => `protože pracujete s klienty, kteří oceňují design a provedení${w}`, (w) => `protože specifikujete osvětlení a potřebujete alternativy s rozměry a technickými podklady${w}`],
      obchod: [(w) => `protože provozujete obchod s osvětlením a designem${w}`, (w) => `protože váš výběr staví na kusech s identitou${w}`, (w) => `protože hledáte produkty s dobrým poměrem designu a ceny${w}`],
    },
    ref: (n, b, p) => `Pro inspiraci posílám ${n}: ${b}${p ? ` Ceníková cena: ${p}.` : ''}`,
    link: 'Podklady s fotkami, rozměry a online nákupem:',
    ctas: {
      hotel: ['Pokud máte zájem, připravím cenovou nabídku pro pokoje a společné prostory včetně vzorků povrchů.', 'Řekněte mi, kolik kusů potřebujete, a pošlu cenu za projekt a termíny výroby.', 'Mohu poslat tři modely s technickými podklady, abyste vybrali ten, který sedí k vašemu stylu.'],
      mayorista: ['Pokud chcete zařadit řadu, pošlu velkoobchodní ceník, minima podle modelu a celý katalog.', 'Řekněte mi objemy a připravím cenové hladiny a podmínky doobjednávek.', 'Pokud chcete nejdřív vyzkoušet, pošlu úvodní sortiment s nejprodávanějšími modely.'],
      studio: ['Pokud to pomůže projektu, pošlu technické podklady, rozměry a varianty povrchů na míru.', 'Pošlete mi typ projektu a navrhnu dva nebo tři kusy s vizualizací světla.', 'Pokud pracujete s pevným rozpočtem, pošlu alternativy podle cenové hladiny bez ztráty provedení.'],
      obchod: ['Pokud chcete zařadit řadu, pošlu velkoobchodní ceny a katalog s technickými podklady.', 'Řekněte mi cenovou hladinu a připravím sortiment, který se rychle prodá.', 'Pokud chcete vidět, jak se to prodává, pošlu fotky a text připravený k publikaci.'],
    },
    call: 'Můžeme se domluvit na krátkém hovoru tento týden?',
    bye: 'S přáním pěkného dne,',
    optout: 'Pokud nechcete dostávat další zprávy, odpovězte BAJA a už vám nenapíšu.',
    subjects: {
      hotel: (c) => `Designové osvětlení GALAPA pro ${c}`,
      mayorista: (c) => `GALAPA × ${c}: lampy do vašeho katalogu`,
      studio: (c) => `Lampy GALAPA pro projekty ${c}`,
      obchod: (c, n) => `${n} od GALAPY pro ${c}`,
    },
  },
};

const LANGUAGE_ALIASES = {
  es: 'es', esar: 'es', esuy: 'es', escl: 'es', pt: 'pt', ptbr: 'pt', brasil: 'pt', brazil: 'pt',
  en: 'en', us: 'en', gb: 'en', it: 'it', italia: 'it', cs: 'cs', czechia: 'cs', checoslovaquia: 'cs',
};

export function languageForBuyer(buyer = {}) {
  const explicit = String(buyer.language || '').toLowerCase().replace(/[^a-z]/g, '');
  if (LANGUAGE_ALIASES[explicit]) return LANGUAGE_ALIASES[explicit];
  const country = String(buyer.country || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/brasil|brazil|portugal|\bbr\b|\bpt\b/.test(country)) return 'pt';
  if (/italia|italy|\bit\b/.test(country)) return 'it';
  if (/chequia|czech|checoslovaquia|\bcz\b/.test(country)) return 'cs';
  if (/argentina|uruguay|chile|espana|spain|mexico|colombia|peru|paraguay|bolivia|ecuador|venezuela|costa rica|panama|guatemala|salvador|honduras|nicaragua|cuba|dominicana|puerto rico|\bar\b|\bmx\b|\bcl\b|\bco\b|\bpe\b|\bes\b|\buy\b|\bpy\b|\bbo\b|\bec\b|\bve\b|\bcr\b|\bpa\b|\bgt\b|\bsv\b|\bhn\b|\bni\b|\bcu\b|\bdo\b|\bpr\b/.test(country)) return 'es';
  // Mercado desconocido: inglés como idioma franco. Antes caía en español y
  // un hotel en Alemania o Japón recibía un correo que no podía leer.
  return 'en';
}

function angleIndex(company, product) {
  const seed = `${company}|${product?.id || product?.name || ''}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return Math.abs(hash) % 3;
}

/* El emisor es Lucian, IA automática; no una persona haciéndose pasar por el dueño. */
function brandIntro(language, brand) {
  const city = brand?.city || 'Santos Lugares';
  const name = brand?.name || 'GALAPA';
  const ai = language === 'en' ? `I am Lucian, an automated artificial intelligence assistant contacting you on behalf of ${name}; I am not a person and not the company owner.`
    : language === 'pt' ? `Sou o Lucian, uma inteligência artificial automatizada entrando em contato em nome da ${name}; não sou uma pessoa nem o dono da empresa.`
      : language === 'it' ? `Sono Lucian, un'intelligenza artificiale automatica che vi contatta per conto di ${name}; non sono una persona né il titolare dell'azienda.`
        : language === 'cs' ? `Jsem Lucian, automatická umělá inteligence, která vás kontaktuje jménem ${name}; nejsem osoba ani vlastník společnosti.`
          : `Soy Lucian, una inteligencia artificial automática que te escribe en nombre de ${name}; no soy una persona ni el dueño de la empresa.`;
  if (language === 'en') return `${ai} ${name} designs and manufactures designer lamps in Argentina; each piece is 3D printed and hand assembled in our workshop in ${city}.`;
  if (language === 'pt') return `${ai} ${name} projeta e fabrica luminárias de design na Argentina; cada peça é impressa em 3D e montada à mão em nosso ateliê em ${city}.`;
  if (language === 'it') return `${ai} ${name} progetta e produce lampade di design in Argentina; ogni pezzo è stampato in 3D e assemblato a mano nel nostro laboratorio a ${city}.`;
  if (language === 'cs') return `${ai} ${name} navrhuje a vyrábí designové lampy v Argentině; každý kus se tiskne na 3D tiskárně a ručně se skládá v naší dílně v ${city}.`;
  return `${ai} ${name} diseña y fabrica lámparas de diseño en Argentina; las piezas se imprimen en 3D y se arman a mano en nuestro taller de ${city}.`;
}

export function buildOutreachEmail({ product, buyer, brand: brandInput, kind: kindInput, angle } = {}) {
  const brand = { ...FALLBACK_BRAND, ...(brandInput || {}) };
  const company = String(buyer?.company || buyer?.nombre || '').trim() || 'equipo';
  const city = String(buyer?.city || buyer?.ciudad || '').trim();
  const rawKind = kindInput || outreachKind(buyer?.type || buyer?.tipo);
  const language = languageForBuyer(buyer);
  const copy = COPY[language] || COPY.es;
  // kindMap is a plain string key into copy.reasons / copy.ctas
  const kind = rawKind === 'hotel' ? 'hotel'
    : rawKind === 'mayorista' ? 'mayorista'
      : rawKind === 'estudio' ? (language === 'it' || language === 'cs' ? 'studio' : 'estudio')
        : language === 'it' ? 'negozio' : language === 'cs' ? 'obchod' : 'tienda';
  const fallbackKind = language === 'it' ? 'negozio' : language === 'cs' ? 'obchod' : language === 'pt' ? 'loja' : 'tienda';
  const reasons = copy.reasons[kind] || copy.reasons[fallbackKind] || copy.reasons[Object.keys(copy.reasons)[0]];
  const ctas = copy.ctas[kind] || copy.ctas[fallbackKind] || copy.ctas[Object.keys(copy.ctas)[0]];
  const index = Number.isInteger(angle) ? Math.abs(angle) % 3 : angleIndex(company, product);
  const where = city ? ` ${language === 'en' ? 'in' : language === 'pt' ? 'em' : language === 'it' ? 'a' : language === 'cs' ? 'v' : 'en'} ${city}` : '';
  const subjectKey = kind;
  const name = String(product?.name || 'la colección GALAPA').trim();
  const url = galapaProductUrl(product?.storefront?.url) || GALAPA_CATALOG_URL;
  const price = formatMoney(product?.price, product?.currency || brand.currency);
  const subjectFn = copy.subjects[subjectKey] || copy.subjects[fallbackKind] || copy.subjects[Object.keys(copy.subjects)[0]];
  const subject = subjectFn(company, name).slice(0, 120);
  const body = [
    copy.hi(company),
    brandIntro(language, brand),
    `${language === 'en' ? 'I am writing' : language === 'pt' ? 'Escrevo' : language === 'it' ? 'Vi scrivo' : language === 'cs' ? 'Píšu' : 'Les escribo'} ${reasons[index](where)}.`,
    copy.ref(name, productBlurb(product), price),
    `${copy.link} ${url}`,
    ctas[index],
    copy.call,
    [copy.bye, `Lucian · asistente de inteligencia artificial automática de ${brand.name}`, [brand.name, brand.tagline].filter(Boolean).join(' · ')].filter(Boolean).join('\n'),
    brand.phone ? `${language === 'en' ? 'WhatsApp' : language === 'pt' ? 'WhatsApp' : language === 'it' ? 'WhatsApp' : language === 'cs' ? 'WhatsApp' : 'WhatsApp'} ${brand.phone}` : '',
    brand.email || '',
    brand.address || '',
    brand.website || '',
    copy.optout,
  ].filter(Boolean).join('\n\n');
  return { subject, body, kind: rawKind, url, language, angle: index };
}

export function isGarbageOutreachBody({ subject, body } = {}) {
  const text = String(body || '').trim();
  if (!text) return true;
  const compact = text.replace(/\s+/g, ' ').trim();
  if (compact.length < 20 || /^[.…\s]+$/.test(compact)) return true;
  if (/^(?:encaje|nota interna|borrador)\s*:/i.test(compact)) return true;
  if (/^encaje\s*:\s*[^\n]+$/i.test(text)) return true;
  if (/\[(?:nombre|name|empresa|company|producto|product|precio|price|enlace|link|ciudad|city)[^\]]*\]|\{\{[^{}\n]+\}\}/i.test(`${subject || ''}\n${text}`)) return true;
  if (/\bxalapa\b/i.test(text)) return true;
  return false;
}

/* Auditoría de una propuesta fría. Es deliberadamente estricta: un correo
   que no identifica al comprador, no muestra el producto o no trae salida
   no debe salir nunca. */
export function auditOutreachEmail({ subject, body, buyer, product } = {}) {
  const problems = [];
  const text = String(body || '').trim();
  const normalized = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const company = String(buyer?.company || buyer?.nombre || '').trim();
  const companyKey = company.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const url = galapaProductUrl(product?.storefront?.url) || '';

  if (text.length < 280) problems.push('El cuerpo es demasiado corto para una propuesta completa.');
  if (/^encaje\s*:/i.test(text)) problems.push('El texto es solo una nota interna de encaje.');
  if (/\[(?:nombre|name|empresa|company|producto|product|precio|price|enlace|link|ciudad|city)[^\]]*\]|\{\{[^{}\n]+\}\}/i.test(`${subject || ''}\n${text}`)) {
    problems.push('Quedaron campos de plantilla sin completar.');
  }
  if (!companyKey || !normalized.includes(companyKey)) problems.push('No menciona el nombre del comprador.');
  if (!/\bgalapa\b/i.test(text)) problems.push('No menciona la marca GALAPA.');
  if (/\bxalapa\b/i.test(text)) problems.push('Menciona Xalapa en vez de GALAPA.');
  if (!/(?:respond[aáeé]\s+baja|unsubscribe|date de baja|no\s+recibir\s+m[aá]s|n[aã]o\s+receber|non\s+ricevere|nechcete\s+dost[aá]vat)/i.test(text)) {
    problems.push('No incluye una vía de baja.');
  }
  if (!/https:\/\/galapa\.com\.ar/i.test(text)) problems.push('No incluye el sitio o el enlace de GALAPA.');
  if (url && !text.includes(url)) problems.push('No incluye el enlace de compra del producto.');
  if (!/(?:precio|pre[çc]o|prezzo|cena|mayorista|atacado|ingrosso|cotiza|or[çc]amento|preventivo|kalkulace)/i.test(text)) problems.push('No ofrece precio ni condiciones comerciales.');
  if (String(subject || '').trim().length < 12) problems.push('El asunto es demasiado corto.');
  if (/^(?:apertura del mensaje|asunto del correo|email subject|subject line|propuesta)$/i.test(String(subject || '').trim())) {
    problems.push('El asunto es un marcador de plantilla.');
  }
  if (text.length > 5000) problems.push('El cuerpo es demasiado largo para un primer contacto.');
  return { ok: problems.length === 0, problems };
}

/* Solo se puede escribir en frío a una dirección publicada por la propia
   empresa en su sitio verificado, nunca a una casilla gratuita ni a un buzón
   técnico (noreply, privacy, jobs...). La evidencia es la publicación: una
   casilla con nombre propio en el dominio de la empresa (p. ej.
   pana@thegluhotel.com) es tan comercial como info@. Exigir solo "info@"
   dejaba fuera a la mayoría de los hoteles y tiendas reales. */
export function isPublishedBusinessAddress(contact = {}, verification = {}) {
  const email = String(contact.email || '').trim().toLowerCase();
  const at = email.lastIndexOf('@');
  if (at <= 0) return false;
  const local = email.slice(0, at);
  const domain = normalizeDomain(email.slice(at + 1));
  const site = normalizeDomain(contact.website || verification.webUrl || '');
  if (!domain || !site || FREE_MAIL.test(domain)) return false;
  if (domain !== site && !domain.endsWith(`.${site}`) && !site.endsWith(`.${domain}`)) return false;
  if (BAD_MAIL.test(local)) return false;
  // Un local-part vacío, numérico o con forma de hash no es una casilla de
  // contacto publicada: suele ser un identificador técnico.
  if (!local || /^\d+$/.test(local) || /^[a-f0-9]{16,}$/i.test(local)) return false;
  if (verification.emailEstado && verification.emailEstado !== 'publico') return false;
  const source = normalizeDomain(verification.emailFuente || '');
  if (source && source !== site && !source.endsWith(`.${site}`) && !site.endsWith(`.${source}`)) return false;
  return true;
}

export { FALLBACK_BRAND };

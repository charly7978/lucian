import { galapaProductUrl } from './galapa-catalog.mjs';
import { inspectSite, normalizeText } from './hunter.mjs';
import { searchWebDetailed } from './search.mjs';
import { isDemoEmail, isValidEmail } from './email.mjs';
import { normalizeDomain, nowISO, truncate } from './util.mjs';
import { XALAPA_DIRECTORY } from './xalapa-directory.mjs';

export const XALAPA_SEARCH_VERSION = 2;

export const XALAPA_SEGMENTS = {
  hoteles: {
    queries: [
      'hotel boutique Buenos Aires Palermo habitaciones reservas sitio oficial',
      'hotel boutique Buenos Aires Recoleta San Telmo hotel habitaciones contacto',
    ],
    required: /\bhotel(?:es)?\b/i,
    evidence: [
      [/\b(?:habitaciones?|suites?|alojamiento|reservas?)\b/i, 'Hotel con alojamiento publicado'],
    ],
  },
  mayoristas: {
    queries: [
      'distribuidora mayorista de iluminación Buenos Aires lámparas venta mayorista',
      'Buenos Aires iluminación de diseño luminarias para proyectos profesionales contacto',
    ],
    required: /iluminaci[oó]n|l[aá]mparas?|luminarias?/i,
    specialty: /(?:iluminaci[oó]n|l[aá]mparas?|luminarias?).{0,100}(?:mayoristas?|proyectos?|profesionales|arquitectos?)|(?:mayoristas?|proyectos?|profesionales|arquitectos?).{0,100}(?:iluminaci[oó]n|l[aá]mparas?|luminarias?)/is,
    exclude: /f[aá]brica de|laboratorio de fabricaci[oó]n|fabricante de luminarias/i,
    evidence: [
      [/\bmayoristas?\b|\bdistribuci[oó]n\b|\bdistribuidores?\b|\bdistribuidoras?\b/i, 'Venta mayorista o distribución publicada'],
      [/\bproyectos?\b|\barquitectos?\b|\bprofesionales\b/i, 'Iluminación para proyectos o profesionales'],
    ],
  },
  distribuidores: {
    queries: [
      'distribuidor de iluminación Buenos Aires lámparas contacto comercial',
      'distribuidora de luminarias Argentina mayorista contacto',
    ],
    required: /iluminaci[oó]n|l[aá]mparas?|luminarias?/i,
    specialty: /(?:iluminaci[oó]n|l[aá]mparas?|luminarias?).{0,100}(?:mayoristas?|distribuidores?|distribuidoras?|distribuci[oó]n|proyectos?|profesionales|arquitectos?)|(?:mayoristas?|distribuidores?|distribuidoras?|distribuci[oó]n|proyectos?|profesionales|arquitectos?).{0,100}(?:iluminaci[oó]n|l[aá]mparas?|luminarias?)/is,
    exclude: /f[aá]brica de|laboratorio de fabricaci[oó]n|fabricante de luminarias/i,
    evidence: [
      [/\bdistribuidores?\b|\bdistribuidoras?\b|\bdistribuci[oó]n\b/i, 'Distribución publicada'],
      [/\bmayoristas?\b/i, 'Venta mayorista publicada'],
      [/\bproyectos?\b|\barquitectos?\b|\bprofesionales\b/i, 'Iluminación para proyectos o profesionales'],
    ],
  },
  tiendas: {
    queries: [
      'tienda de iluminación de diseño Buenos Aires lámparas showroom',
      'showroom de lámparas de diseño CABA catálogo marcas',
    ],
    required: /iluminaci[oó]n|l[aá]mparas?|luminarias?/i,
    exclude: /f[aá]brica de|laboratorio de fabricaci[oó]n|fabricante de luminarias/i,
    evidence: [
      [/\b(?:showroom|tienda|cat[aá]logo|colecci[oó]n|marcas?)\b/i, 'Tienda o showroom de iluminación'],
      [/\b(?:dise[nñ]adores?|arquitectos?|proyectos?)\b/i, 'Iluminación para diseño y proyectos'],
    ],
  },
  estudios: {
    queries: [
      'estudio de interiorismo Buenos Aires iluminación proyectos',
      'estudio de arquitectura Buenos Aires iluminación de diseño',
    ],
    required: /interiorismo|arquitectura|estudio|dise[nñ]o de interiores/i,
    evidence: [
      [/\b(?:proyectos?|obras?|interiores?|iluminaci[oó]n)\b/i, 'Estudio con proyectos de interiorismo'],
    ],
  },
};

const excludedDomains = /(?:^|\.)(?:galapa\.com\.ar|instagram\.com|facebook\.com|linkedin\.com|youtube\.com|wikipedia\.org|mercadolibre\.com(?:\.ar)?|booking\.com|tripadvisor\.[a-z.]+|expedia\.[a-z.]+|airbnb\.[a-z.]+|kayak\.[a-z.]+|agoda\.com|despegar\.[a-z.]+|trivago\.[a-z.]+|google\.[a-z.]+|estilosdeco\.com|yably\.com\.ar|paginasamarillas\.com\.ar|cylex\.com\.ar|behance\.net|houzz\.com|houzz\.com\.ar|landhi\.com\.ar|pinterest\.[a-z.]+|all-hotels\.com|hotelcheckout\.net)$/i;

export function xalapaProducts(products) {
  return products.filter((product) => !product.demo && product.status === 'listo' && product.storefront?.available
    && galapaProductUrl(product.storefront?.url) && Number(product.price) > 0);
}

function websiteOrigin(url) {
  try {
    const source = new URL(url);
    if (!['http:', 'https:'].includes(source.protocol) || source.username || source.password) return '';
    return source.origin;
  } catch {
    return '';
  }
}

const GENERIC_TITLE = /^(?:contacto(?:\s+y\s+c[oó]mo llegar)?|c[oó]mo llegar|inicio|home|portada|bienvenidos?|reservas?|habitaciones?|suites?|servicios?|galer[ií]a|men[uú]|tienda(?: online)?|cat[aá]logo|productos?|colecci[oó]n|proyectos?|nosotros|about(?: us)?|sitio oficial|official site|venta mayorista(?: de luminarias)?|mayorista(?: de iluminaci[oó]n)?|distribuidor(?: de iluminaci[oó]n)?|iluminaci[oó]n(?: de dise[nñ]o)?|dise[nñ]o de interiores|estudio de (?:dise[nñ]o|arquitectura|interiorismo)|hotel boutique(?: en .*)?|l[aá]mparas?(?: de dise[nñ]o)?|luminarias?(?: de dise[nñ]o)?|showroom(?: de iluminaci[oó]n)?|decoraci[oó]n)$/i;
const TITLE_SEPARATORS = /\s*(?:\||–|—|·|•)\s*|\s+-\s+/;

function titleParts(value) {
  return String(value || '').split(TITLE_SEPARATORS).map((part) => part.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

function looksLikeDomain(value) {
  const text = String(value || '').trim();
  return /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(text)
    || /\.(?:com|ar|net|org|io|co|es|mx|cl|br|uy|pe|de|fr|it|uk|us|ca|au|nz|jp|cn)(?:\.[a-z]{2})?$/i.test(text);
}

function domainLabel(domain) {
  const label = String(domain || '').replace(/^www\./i, '').split('.')[0].replace(/[-_]+/g, ' ').trim();
  return label.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

/* "Bromelia Hotel" -> "Bromelia"; "The Glu Boutique Hotel Palermo" -> "The Glu".
   No tocamos nombres que empiezan con la categoría ("Hotel Casa Lucía"). */
function trimCategoryTail(name) {
  return String(name || '')
    .replace(/\s+(?:boutique\s+)?(?:hotel|hostel|hostal|resort|posada|pousada|tienda|showroom|estudio|studio|galer[ií]a|iluminaci[oó]n|l[aá]mparas?|luminarias?|decoraci[oó]n|interiorismo|arquitectura)(?:\s+.*)?$/i, '')
    .trim();
}

export function cleanProspectName({ siteTitle = '', searchTitle = '', domain = '' } = {}) {
  const label = normalizeText(String(domain || '').replace(/^www\./i, '').split('.')[0]).replace(/\s+/g, '');
  const seen = new Set();
  for (const candidate of [...titleParts(siteTitle), ...titleParts(searchTitle)]) {
    const key = normalizeText(candidate);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (GENERIC_TITLE.test(candidate) || looksLikeDomain(candidate)) continue;
    if (candidate.length < 2 || candidate.length > 90) continue;
    if (label && key.replace(/\s+/g, '') === label) continue;
    if (/contacto|c[oó]mo llegar/i.test(candidate) && candidate.split(/\s+/).length > 2) continue;
    const trimmed = trimCategoryTail(candidate);
    const name = (trimmed.length >= 2 ? trimmed : candidate).replace(/^[-–—:·|]+|[-–—:·|]+$/g, '').trim();
    if (!name || GENERIC_TITLE.test(name) || looksLikeDomain(name)) continue;
    return truncate(name, 88);
  }
  return truncate(domainLabel(domain) || 'Contacto', 88);
}

function assessWebsite(site, origin, segment, searchTitle) {
  const domain = normalizeDomain(origin);
  const pages = site.pages.filter((page) => normalizeDomain(page) === domain);
  const text = `${site.title} ${site.sample}`;
  if (!site.reachable || !pages.length || !segment.required.test(text)
    || !(/buenos aires|argentina/i.test(text) || domain.endsWith('.ar'))) return null;
  if (/cerrado definitivamente|cerr[oó] sus puertas|permanently closed/i.test(text)) return null;
  if (segment.exclude && segment.exclude.test(text)) return null;
  const match = segment.evidence.find(([pattern]) => pattern.test(text));
  if (!match) return null;
  if (segment.specialty && !segment.required.test(`${site.title} ${domain}`)
    && !segment.specialty.test(site.sample)) return null;
  const published = site.emails.find(({ email, source }) => {
    const emailDomain = normalizeDomain(email.split('@').at(-1));
    return normalizeDomain(source) === domain && isValidEmail(email) && !isDemoEmail(email)
      && (emailDomain === domain || emailDomain.endsWith(`.${domain}`) || domain.endsWith(`.${emailDomain}`));
  });
  const website = pages[0];
  const contactUrl = published?.source || pages.find((page) => /\/contact(?:o|ar)?(?:[/?#]|$)/i.test(page)) || website;
  const name = cleanProspectName({ siteTitle: site.title, searchTitle, domain });
  return {
    id: domain,
    name,
    website,
    contactUrl,
    email: published?.email || '',
    evidence: match[1],
  };
}

export async function findXalapaProspects(settings, key, { search, inspect } = {}) {
  const doSearch = search || searchWebDetailed;
  const doInspect = inspect || inspectSite;
  const useSeeds = !search && !inspect;
  const segment = XALAPA_SEGMENTS[key];
  const found = new Map();
  const engines = new Set();
  const visited = new Set();
  let searchReturnedResults = false;
  const result = () => ({
    version: XALAPA_SEARCH_VERSION,
    at: nowISO(),
    checked: visited.size,
    engines: [...engines],
    status: found.size ? 'found' : searchReturnedResults ? 'empty' : 'unavailable',
    prospects: [...found.values()].sort((a, b) => Number(Boolean(b.email)) - Number(Boolean(a.email))).slice(0, 8),
  });

  /* El directorio semilla se comprueba en vivo igual que un resultado de
     búsqueda: se visita el sitio, se exige el rubro y se toma solo el email
     publicado en ese dominio. Así la prospección no muere cuando un buscador
     sin clave bloquea las consultas automatizadas. */
  const seedEntries = useSeeds ? (XALAPA_DIRECTORY[key] || []) : [];
  const seedCandidates = seedEntries
    .map((entry) => ({ origin: websiteOrigin(entry.web), title: entry.name }))
    .filter(({ origin }) => {
      const domain = normalizeDomain(origin);
      if (!domain || excludedDomains.test(domain) || visited.has(domain)) return false;
      visited.add(domain);
      return true;
    });
  const seedVerified = await Promise.allSettled(seedCandidates.map(async ({ origin, title }) => {
    const site = await doInspect(origin, { maxPages: 2 });
    return assessWebsite(site, origin, segment, title);
  }));
  for (const item of seedVerified) {
    if (item.status === 'fulfilled' && item.value) found.set(item.value.id, item.value);
  }
  if (found.size >= 3) return result();

  for (const query of segment.queries) {
    const results = await doSearch(settings, query, { count: 10, attempts: 2 }).catch(() => ({ results: [] }));
    if (results.engine) engines.add(results.engine);
    if (results.results.length) searchReturnedResults = true;
    const candidates = [];
    for (const resultItem of results.results) {
      const origin = websiteOrigin(resultItem.url);
      const domain = normalizeDomain(origin);
      if (!domain || excludedDomains.test(domain) || visited.has(domain)) continue;
      visited.add(domain);
      candidates.push({ origin, title: resultItem.title });
      if (candidates.length === 7) break;
    }
    const verified = await Promise.allSettled(candidates.map(async ({ origin, title }) => {
      const site = await doInspect(origin, { maxPages: 2 });
      return assessWebsite(site, origin, segment, title);
    }));
    for (const item of verified) {
      if (item.status === 'fulfilled' && item.value) found.set(item.value.id, item.value);
    }
    if (found.size >= 3) break;
  }

  return result();
}

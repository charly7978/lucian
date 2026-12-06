// Esquema de la base. Una sola fuente de verdad para todo el sistema.
// Se aplica de forma idempotente al abrir la conexion.

export const VERSION_ESQUEMA = 1;

export const DDL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA synchronous = NORMAL;

CREATE TABLE IF NOT EXISTS kv (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL,
  actualizado_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS paises (
  codigo TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  idioma TEXT NOT NULL,
  moneda TEXT NOT NULL,
  zona TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'inactivo',
  notas TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS productos (
  id TEXT PRIMARY KEY,
  sku TEXT UNIQUE,
  nombre TEXT NOT NULL,
  resumen TEXT NOT NULL DEFAULT '',
  descripcion TEXT NOT NULL DEFAULT '',
  precio_ars INTEGER NOT NULL DEFAULT 0,
  material TEXT NOT NULL DEFAULT '',
  medidas TEXT NOT NULL DEFAULT '',
  colores TEXT NOT NULL DEFAULT '',
  plazo_dias INTEGER NOT NULL DEFAULT 0,
  capacidad_semanal INTEGER NOT NULL DEFAULT 0,
  url TEXT NOT NULL DEFAULT '',
  nicho TEXT NOT NULL DEFAULT '',
  imagenes TEXT NOT NULL DEFAULT '[]',
  activo INTEGER NOT NULL DEFAULT 1,
  creado_en TEXT NOT NULL,
  actualizado_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS precios (
  id TEXT PRIMARY KEY,
  producto_id TEXT NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  mercado TEXT NOT NULL,
  moneda TEXT NOT NULL,
  mayorista_centavos INTEGER NOT NULL DEFAULT 0,
  minorista_centavos INTEGER NOT NULL DEFAULT 0,
  vigente_desde TEXT NOT NULL,
  nota TEXT NOT NULL DEFAULT '',
  UNIQUE(producto_id, mercado)
);

CREATE TABLE IF NOT EXISTS dominios_envio (
  id TEXT PRIMARY KEY,
  dominio TEXT NOT NULL UNIQUE,
  remitente_email TEXT NOT NULL,
  remitente_nombre TEXT NOT NULL,
  limite_diario INTEGER NOT NULL DEFAULT 20,
  etapa_calentamiento INTEGER NOT NULL DEFAULT 1,
  estado TEXT NOT NULL DEFAULT 'activo',
  notas TEXT NOT NULL DEFAULT '',
  creado_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS envios_por_dia (
  dominio_id TEXT NOT NULL REFERENCES dominios_envio(id) ON DELETE CASCADE,
  dia TEXT NOT NULL,
  enviados INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (dominio_id, dia)
);

CREATE TABLE IF NOT EXISTS prospectos (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  empresa TEXT NOT NULL DEFAULT '',
  sitio_web TEXT NOT NULL DEFAULT '',
  pais TEXT NOT NULL DEFAULT '',
  ciudad TEXT NOT NULL DEFAULT '',
  idioma TEXT NOT NULL DEFAULT 'es',
  segmento TEXT NOT NULL DEFAULT '',
  url_origen_email TEXT NOT NULL DEFAULT '',
  verificado_en TEXT,
  estado TEXT NOT NULL DEFAULT 'nuevo',
  puntaje INTEGER NOT NULL DEFAULT 0,
  notas TEXT NOT NULL DEFAULT '',
  ultimo_contacto_en TEXT,
  creado_en TEXT NOT NULL,
  actualizado_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS campanas (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  mercado TEXT NOT NULL DEFAULT '',
  segmento TEXT NOT NULL DEFAULT '',
  producto_id TEXT REFERENCES productos(id) ON DELETE SET NULL,
  estado TEXT NOT NULL DEFAULT 'borrador',
  tope_diario INTEGER NOT NULL DEFAULT 50,
  creado_en TEXT NOT NULL,
  actualizado_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mensajes (
  id TEXT PRIMARY KEY,
  campana_id TEXT REFERENCES campanas(id) ON DELETE SET NULL,
  prospecto_id TEXT NOT NULL REFERENCES prospectos(id) ON DELETE CASCADE,
  producto_id TEXT REFERENCES productos(id) ON DELETE SET NULL,
  dominio_id TEXT REFERENCES dominios_envio(id) ON DELETE SET NULL,
  canal TEXT NOT NULL DEFAULT 'email',
  idioma TEXT NOT NULL DEFAULT 'es',
  asunto TEXT NOT NULL DEFAULT '',
  cuerpo TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'borrador',
  puntaje_calidad INTEGER NOT NULL DEFAULT 0,
  informe_calidad TEXT NOT NULL DEFAULT '{}',
  programado_para TEXT,
  enviado_en TEXT,
  cabecera_message_id TEXT,
  proveedor TEXT NOT NULL DEFAULT '',
  motivo_rebote TEXT NOT NULL DEFAULT '',
  respondido_en TEXT,
  creado_en TEXT NOT NULL,
  actualizado_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS conversaciones (
  id TEXT PRIMARY KEY,
  prospecto_id TEXT NOT NULL REFERENCES prospectos(id) ON DELETE CASCADE,
  asunto TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'abierta',
  ultima_actividad_en TEXT NOT NULL,
  creado_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bandeja (
  id TEXT PRIMARY KEY,
  conversacion_id TEXT REFERENCES conversaciones(id) ON DELETE SET NULL,
  prospecto_id TEXT REFERENCES prospectos(id) ON DELETE SET NULL,
  remitente TEXT NOT NULL,
  nombre_remitente TEXT NOT NULL DEFAULT '',
  asunto TEXT NOT NULL DEFAULT '',
  cuerpo TEXT NOT NULL DEFAULT '',
  recibido_en TEXT NOT NULL,
  clasificacion TEXT NOT NULL DEFAULT 'sin_clasificar',
  intencion TEXT NOT NULL DEFAULT '',
  sentimiento TEXT NOT NULL DEFAULT '',
  requiere_respuesta INTEGER NOT NULL DEFAULT 1,
  atendido_en TEXT,
  uid_proveedor TEXT UNIQUE,
  creado_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS supresiones (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  dominio TEXT NOT NULL DEFAULT '',
  motivo TEXT NOT NULL,
  origen TEXT NOT NULL DEFAULT 'manual',
  creado_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trabajos (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL,
  carga TEXT NOT NULL DEFAULT '{}',
  clave_dedupe TEXT NOT NULL UNIQUE,
  estado TEXT NOT NULL DEFAULT 'pendiente',
  intentos INTEGER NOT NULL DEFAULT 0,
  max_intentos INTEGER NOT NULL DEFAULT 5,
  ejecutar_despues TEXT NOT NULL,
  bloqueado_hasta TEXT,
  ultimo_error TEXT NOT NULL DEFAULT '',
  creado_en TEXT NOT NULL,
  actualizado_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS eventos (
  id TEXT PRIMARY KEY,
  en TEXT NOT NULL,
  nivel TEXT NOT NULL DEFAULT 'info',
  tema TEXT NOT NULL DEFAULT '',
  mensaje TEXT NOT NULL DEFAULT '',
  datos TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_prospectos_pais_estado ON prospectos(pais, estado);
CREATE INDEX IF NOT EXISTS idx_prospectos_estado_puntaje ON prospectos(estado, puntaje DESC);
CREATE INDEX IF NOT EXISTS idx_mensajes_estado ON mensajes(estado, programado_para);
CREATE INDEX IF NOT EXISTS idx_mensajes_prospecto ON mensajes(prospecto_id);
CREATE INDEX IF NOT EXISTS idx_bandeja_pendiente ON bandeja(requiere_respuesta, atendido_en);
CREATE INDEX IF NOT EXISTS idx_trabajos_listos ON trabajos(estado, ejecutar_despues);
CREATE INDEX IF NOT EXISTS idx_eventos_fecha ON eventos(en DESC);
CREATE INDEX IF NOT EXISTS idx_conversaciones_prospecto ON conversaciones(prospecto_id);
`;

export const PAISES_INICIALES = [
  { codigo: "AR", nombre: "Argentina", idioma: "es", moneda: "ARS", zona: "America/Argentina/Buenos_Aires", estado: "activo", notas: "Mercado base. Envio nacional, precio de lista." },
  { codigo: "UY", nombre: "Uruguay", idioma: "es", moneda: "USD", zona: "America/Montevideo", estado: "activo", notas: "Cercania, envio terrestre." },
  { codigo: "CL", nombre: "Chile", idioma: "es", moneda: "USD", zona: "America/Santiago", estado: "activo", notas: "Envio terrestre por Mendoza." },
  { codigo: "PY", nombre: "Paraguay", idioma: "es", moneda: "USD", zona: "America/Asuncion", estado: "activo", notas: "Envio terrestre." },
  { codigo: "BO", nombre: "Bolivia", idioma: "es", moneda: "USD", zona: "America/La_Paz", estado: "activo", notas: "Envio terrestre." },
  { codigo: "PE", nombre: "Peru", idioma: "es", moneda: "USD", zona: "America/Lima", estado: "activo", notas: "Aereo." },
  { codigo: "CO", nombre: "Colombia", idioma: "es", moneda: "USD", zona: "America/Bogota", estado: "activo", notas: "Aereo." },
  { codigo: "MX", nombre: "Mexico", idioma: "es", moneda: "USD", zona: "America/Mexico_City", estado: "activo", notas: "Aereo. Revisar aranceles." },
  { codigo: "ES", nombre: "Espana", idioma: "es", moneda: "EUR", zona: "Europe/Madrid", estado: "activo", notas: "Idioma compartido. IVA y aranceles UE." },
  { codigo: "PT", nombre: "Portugal", idioma: "pt", moneda: "EUR", zona: "Europe/Lisbon", estado: "activo", notas: "Idioma propio. UE." },
  { codigo: "US", nombre: "Estados Unidos", idioma: "en", moneda: "USD", zona: "America/New_York", estado: "activo", notas: "Ingles. CAN-SPAM." },
  { codigo: "GB", nombre: "Reino Unido", idioma: "en", moneda: "GBP", zona: "Europe/London", estado: "activo", notas: "Ingles. UK GDPR." },
  { codigo: "DE", nombre: "Alemania", idioma: "de", moneda: "EUR", zona: "Europe/Berlin", estado: "inactivo", notas: "Aleman. GDPR estricto: requiere opt-in." },
  { codigo: "FR", nombre: "Francia", idioma: "fr", moneda: "EUR", zona: "Europe/Paris", estado: "inactivo", notas: "Frances. GDPR estricto." },
  { codigo: "IT", nombre: "Italia", idioma: "it", moneda: "EUR", zona: "Europe/Rome", estado: "activo", notas: "Italiano. Diseno de interiores fuerte." },
  { codigo: "NL", nombre: "Paises Bajos", idioma: "nl", moneda: "EUR", zona: "Europe/Amsterdam", estado: "activo", notas: "Ingles aceptado en B2B." },
  { codigo: "DK", nombre: "Dinamarca", idioma: "da", moneda: "EUR", zona: "Europe/Copenhagen", estado: "activo", notas: "Ingles aceptado en B2B." },
  { codigo: "SE", nombre: "Suecia", idioma: "sv", moneda: "EUR", zona: "Europe/Stockholm", estado: "activo", notas: "Ingles aceptado en B2B." },
  { codigo: "AU", nombre: "Australia", idioma: "en", moneda: "AUD", zona: "Australia/Sydney", estado: "activo", notas: "Ingles. Envio largo." },
  { codigo: "AE", nombre: "Emiratos Arabes Unidos", idioma: "en", moneda: "USD", zona: "Asia/Dubai", estado: "activo", notas: "Ingles. Alto poder de compra, hospitalidad." },
];

export const DOMINIOS_INICIALES = [];

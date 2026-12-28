const CANONICAL_KEYS = Object.freeze([
  'appianVersion', 'maxRequestsPerMinute', 'autoTxtLineThreshold',
  'aiModel', 'apiKeyOverride', 'ttsRate', 'officialDocs',
]);

const OFFICIAL_DOCS_KEYS = Object.freeze([
  'enabled', 'restrictToAllowedDomains', 'allowedDomains',
  'docPathSegment', 'fallbackToAnyVersion',
]);

const DEFAULT_OFFICIAL_DOCS = Object.freeze({
  enabled: true,
  restrictToAllowedDomains: true,
  allowedDomains: Object.freeze(['https://docs.appian.com', 'https://community.appian.com']),
  docPathSegment: '/suite/help/',
  fallbackToAnyVersion: true,
});

const VERSION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function validateInteger(value, min, max, name) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} debe ser un entero entre ${min} y ${max}.`);
  }
  return value;
}

function validateRate(value, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(`ttsRate debe ser un número entre ${min} y ${max}.`);
  }
  return value;
}

function validateText(value, maxLength, name) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maxLength) {
    throw new Error(`${name} debe ser una cadena no vacía de máximo ${maxLength} caracteres.`);
  }
  return value.trim();
}

function validateBoolean(value, name) {
  if (typeof value !== 'boolean') throw new Error(`${name} debe ser un valor booleano.`);
  return value;
}

function validateApiKey(value, maxLength) {
  if (value === null || value === '') return null;
  return validateText(value, maxLength, 'apiKeyOverride');
}

function validateAppianVersion(value, maxLength) {
  if (value === null || value === '') return null;
  if (typeof value !== 'string') throw new Error('appianVersion debe ser texto o null.');
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > maxLength || !VERSION_PATTERN.test(trimmed)) {
    throw new Error(`appianVersion debe tener formato válido y máximo ${maxLength} caracteres.`);
  }
  return trimmed;
}

function validateDocPathSegment(value, maxLength) {
  const segment = validateText(value, maxLength, 'officialDocs.docPathSegment');
  if (!segment.startsWith('/') || /[\s?#]/.test(segment)) {
    throw new Error('officialDocs.docPathSegment debe iniciar con "/" y no contener espacios, ? ni #.');
  }
  return segment;
}

function normalizeAllowedDomain(entry) {
  if (typeof entry !== 'string' || entry.trim().length === 0) {
    throw new Error('Cada dominio de officialDocs.allowedDomains debe ser una URL HTTPS válida.');
  }
  let parsed;
  try { parsed = new URL(entry.trim()); } catch { throw new Error(`Dominio inválido: ${entry}`); }
  if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) {
    throw new Error(`Dominio no permitido (solo HTTPS sin credenciales): ${entry}`);
  }
  if (parsed.search || parsed.hash || parsed.pathname !== '/') {
    throw new Error(`Cada dominio debe ser un origen puro sin ruta ni parámetros: ${entry}`);
  }
  return parsed.origin;
}

function validateAllowedDomains(value, maxAllowedDomains) {
  if (!Array.isArray(value)) throw new Error('officialDocs.allowedDomains debe ser una lista.');
  if (value.length > maxAllowedDomains) {
    throw new Error(`officialDocs.allowedDomains admite máximo ${maxAllowedDomains} dominios.`);
  }
  return Array.from(new Set(value.map(normalizeAllowedDomain)));
}

function validateOfficialDocs(value, current, bounds) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('officialDocs debe ser un objeto JSON.');
  }
  const unknown = Object.keys(value).filter((key) => !OFFICIAL_DOCS_KEYS.includes(key));
  if (unknown.length > 0) throw new Error(`Parámetros no permitidos en officialDocs: ${unknown.join(', ')}.`);
  const src = current && typeof current === 'object' && !Array.isArray(current) ? current : {};
  const merged = Object.fromEntries(OFFICIAL_DOCS_KEYS.map((k) => [k, k in src ? src[k] : DEFAULT_OFFICIAL_DOCS[k]]));
  merged.allowedDomains = Array.isArray(merged.allowedDomains) ? [...merged.allowedDomains] : [...DEFAULT_OFFICIAL_DOCS.allowedDomains];
  const rules = {
    enabled: (v) => validateBoolean(v, 'officialDocs.enabled'),
    restrictToAllowedDomains: (v) => validateBoolean(v, 'officialDocs.restrictToAllowedDomains'),
    fallbackToAnyVersion: (v) => validateBoolean(v, 'officialDocs.fallbackToAnyVersion'),
    docPathSegment: (v) => validateDocPathSegment(v, bounds.docPathSegmentMaxLength || 120),
    allowedDomains: (v) => validateAllowedDomains(v, bounds.maxAllowedDomains || 20),
  };
  for (const key of OFFICIAL_DOCS_KEYS) if (key in value) merged[key] = rules[key](value[key]);
  if (merged.enabled && merged.restrictToAllowedDomains && merged.allowedDomains.length === 0) {
    throw new Error('officialDocs.allowedDomains requiere al menos un dominio HTTPS si la restricción está activa.');
  }
  return merged;
}

function buildValidators(bounds, settings) {
  return {
    appianVersion: (v) => validateAppianVersion(v, bounds.appianVersionMaxLength || 20),
    maxRequestsPerMinute: (v) => validateInteger(
      v, bounds.minRequestsPerMinute, bounds.maxRequestsPerMinute, 'maxRequestsPerMinute',
    ),
    autoTxtLineThreshold: (v) => validateInteger(
      v, bounds.minAutoTxtLineThreshold, bounds.maxAutoTxtLineThreshold, 'autoTxtLineThreshold',
    ),
    ttsRate: (v) => validateRate(v, bounds.minTtsRate, bounds.maxTtsRate),
    aiModel: (v) => validateText(v, bounds.aiModelMaxLength, 'aiModel'),
    apiKeyOverride: (v) => validateApiKey(v, bounds.apiKeyMaxLength),
    officialDocs: (v) => validateOfficialDocs(v, settings.officialDocs, bounds),
  };
}

function validateConfigPatch(partialData, settings) {
  if (!partialData || typeof partialData !== 'object' || Array.isArray(partialData)) {
    throw new Error('La configuración debe ser un objeto JSON.');
  }
  const unknown = Object.keys(partialData).filter((key) => !CANONICAL_KEYS.includes(key));
  if (unknown.length > 0) throw new Error(`Parámetros no permitidos: ${unknown.join(', ')}.`);
  const validators = buildValidators(settings.validation, settings);
  const patch = {};
  for (const key of CANONICAL_KEYS) {
    if (key in partialData) patch[key] = validators[key](partialData[key]);
  }
  return patch;
}

module.exports = { CANONICAL_KEYS, DEFAULT_OFFICIAL_DOCS, validateConfigPatch };

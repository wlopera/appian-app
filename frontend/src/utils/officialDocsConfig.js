import { GROUNDING_MODE_LABELS, OFFICIAL_DOCS_DEFAULTS } from '../config/uiConfig.js';

const VERSION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function normalizeOfficialDocsState(officialDocs) {
  const src = officialDocs && typeof officialDocs === 'object' && !Array.isArray(officialDocs) ? officialDocs : {};
  const domains = Array.isArray(src.allowedDomains) ? src.allowedDomains : OFFICIAL_DOCS_DEFAULTS.allowedDomains;
  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : OFFICIAL_DOCS_DEFAULTS.enabled,
    restrictToAllowedDomains: typeof src.restrictToAllowedDomains === 'boolean'
      ? src.restrictToAllowedDomains
      : OFFICIAL_DOCS_DEFAULTS.restrictToAllowedDomains,
    fallbackToAnyVersion: typeof src.fallbackToAnyVersion === 'boolean'
      ? src.fallbackToAnyVersion
      : OFFICIAL_DOCS_DEFAULTS.fallbackToAnyVersion,
    docPathSegment: typeof src.docPathSegment === 'string' && src.docPathSegment.trim()
      ? src.docPathSegment
      : OFFICIAL_DOCS_DEFAULTS.docPathSegment,
    allowedDomainsText: domains.join('\n'),
  };
}

export function parseAllowedDomainsText(rawText) {
  return String(rawText || '')
    .split(/[\r\n,]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function validateAppianVersionInput(rawValue) {
  if (rawValue === null || rawValue === undefined) return { valid: true, value: null };
  if (typeof rawValue !== 'string') return { valid: false, error: 'La versión de Appian debe ser texto.' };
  const trimmed = rawValue.trim();
  if (!trimmed) return { valid: true, value: null };
  const maxLen = OFFICIAL_DOCS_DEFAULTS.appianVersionMaxLength;
  if (trimmed.length > maxLen || !VERSION_PATTERN.test(trimmed)) {
    return { valid: false, error: `La versión de Appian debe tener formato válido y máximo ${maxLen} caracteres.` };
  }
  return { valid: true, value: trimmed };
}

export function normalizeHttpsOrigin(entry) {
  const raw = typeof entry === 'string' ? entry.trim() : '';
  if (!raw) throw new Error('Cada dominio permitido debe ser una URL HTTPS válida.');
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Dominio inválido: ${raw}`);
  }
  if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) {
    throw new Error(`Dominio no permitido (solo HTTPS sin credenciales): ${raw}`);
  }
  if (parsed.search || parsed.hash || parsed.pathname !== '/') {
    throw new Error(`Cada dominio debe ser un origen HTTPS sin ruta ni parámetros: ${raw}`);
  }
  return parsed.origin;
}

function validateDocPathSegmentInput(rawSegment) {
  const trimmed = String(rawSegment || '').trim();
  const maxLen = OFFICIAL_DOCS_DEFAULTS.docPathSegmentMaxLength;
  if (!trimmed || trimmed.length > maxLen || !trimmed.startsWith('/') || /[\s?#]/.test(trimmed)) {
    return {
      valid: false,
      error: `El segmento de ruta de docs debe iniciar con "/", máximo ${maxLen} caracteres y sin espacios, ? ni #.`,
    };
  }
  return { valid: true, value: trimmed };
}

export function validateOfficialDocsForm({ appianVersion, officialDocs } = {}) {
  const versionCheck = validateAppianVersionInput(appianVersion);
  if (!versionCheck.valid) return versionCheck;

  const docs = officialDocs || {};
  const segmentCheck = validateDocPathSegmentInput(docs.docPathSegment);
  if (!segmentCheck.valid) return segmentCheck;

  const rawDomains = parseAllowedDomainsText(docs.allowedDomainsText);
  if (rawDomains.length > OFFICIAL_DOCS_DEFAULTS.maxAllowedDomains) {
    return { valid: false, error: `Máximo ${OFFICIAL_DOCS_DEFAULTS.maxAllowedDomains} dominios permitidos.` };
  }

  let allowedDomains;
  try {
    allowedDomains = Array.from(new Set(rawDomains.map(normalizeHttpsOrigin)));
  } catch (caught) {
    return { valid: false, error: caught.message };
  }

  const enabled = Boolean(docs.enabled);
  const restrictToAllowedDomains = Boolean(docs.restrictToAllowedDomains);
  if (enabled && restrictToAllowedDomains && allowedDomains.length === 0) {
    return { valid: false, error: 'Debes indicar al menos un dominio HTTPS permitido cuando la restricción está activa.' };
  }

  return {
    valid: true,
    appianVersion: versionCheck.value,
    officialDocs: {
      enabled,
      restrictToAllowedDomains,
      fallbackToAnyVersion: Boolean(docs.fallbackToAnyVersion),
      docPathSegment: segmentCheck.value,
      allowedDomains,
    },
  };
}

export function getGroundingModeBadge(mode) {
  if (mode === 'official_search_restricted') return { label: GROUNDING_MODE_LABELS.official_search_restricted, tone: 'info' };
  if (mode === 'official_search_open') return { label: GROUNDING_MODE_LABELS.official_search_open, tone: 'warning' };
  if (mode === 'official_url') return { label: GROUNDING_MODE_LABELS.official_url, tone: 'info' };
  return { label: GROUNDING_MODE_LABELS.model_only, tone: 'neutral' };
}

export function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

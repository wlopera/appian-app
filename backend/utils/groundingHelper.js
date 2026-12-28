const { urlMinContentChars: DEFAULT_MIN_CONTENT_CHARS } = require('../config/appConfig.json');
const DEFAULT_OFFICIAL_DOCS = {
  enabled: true,
  restrictToAllowedDomains: true,
  allowedDomains: ['https://docs.appian.com', 'https://community.appian.com'],
  docPathSegment: '/suite/help/',
  fallbackToAnyVersion: true,
};
const APPIAN_TRIGGER_RE = /\b(?:a![A-Za-z_]\w*|(?:recordType|rule|cons)!(?:[A-Za-z0-9_]+|"[^"]+")|APNX-[A-Z0-9-]+)/i;
const TITLE_VERSION_RE = /\b(?:appian\s+|version\s+|v)(\d+\.\d+)\b/i;

function resolveOfficialDocs(currentConfig) {
  const custom = (currentConfig && currentConfig.officialDocs) || {};
  return {
    ...DEFAULT_OFFICIAL_DOCS,
    ...custom,
    allowedDomains: Array.isArray(custom.allowedDomains) ? custom.allowedDomains : DEFAULT_OFFICIAL_DOCS.allowedDomains,
    docPathSegment: typeof custom.docPathSegment === 'string' && custom.docPathSegment.trim() ? custom.docPathSegment.trim() : DEFAULT_OFFICIAL_DOCS.docPathSegment,
  };
}

function extractAllowedHosts(officialDocs) {
  const domains = Array.isArray(officialDocs && officialDocs.allowedDomains) ? officialDocs.allowedDomains : [];
  const hosts = domains.map((raw) => {
    try {
      const parsed = new URL(String(raw || '').trim());
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.hostname.toLowerCase() : null;
    } catch {
      return null;
    }
  }).filter(Boolean);
  return [...new Set(hosts)];
}

function sanitizeSourceUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? `${parsed.origin}${parsed.pathname}` : '';
  } catch {
    return '';
  }
}

function hasAppianTriggers(payload = {}) {
  if (payload.mode === 'debug') return true;
  const partTexts = Array.isArray(payload.parts)
    ? payload.parts.filter((p) => p && typeof p.text === 'string' && !p.text.startsWith('[CONTENIDO_URL_EXTRAIDO:')).map((p) => p.text)
    : [];
  const candidates = [payload.prompt, payload.previousCode, ...partTexts];
  return candidates.some((text) => typeof text === 'string' && APPIAN_TRIGGER_RE.test(text));
}

function hasSufficientDesignerReference(currentConfig, payload = {}, options = {}) {
  if (payload.mode !== 'debug' || (payload.debugReference && payload.debugReference.hasDesignerText === false)) return false;
  const summary = typeof payload.debugReferenceSummary === 'string' ? payload.debugReferenceSummary.trim() : '';
  const minChars = Number(options.minContentChars ?? (currentConfig && currentConfig.urlMinContentChars) ?? DEFAULT_MIN_CONTENT_CHARS);
  return summary.length >= minChars;
}

function shouldUseGoogleSearch(currentConfig, payload = {}, options = {}) {
  if (hasSufficientDesignerReference(currentConfig, payload, options) && !payload.detectedUrl) return false;
  if (payload.urlFallbackRequired) return true;
  if (payload.urlExtractionStatus && payload.urlExtractionStatus !== 'none') return false;
  return Boolean(resolveOfficialDocs(currentConfig).enabled && hasAppianTriggers(payload));
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isOfficialSource(urlString, title, allowedHosts) {
  if (!Array.isArray(allowedHosts) || !allowedHosts.length) return false;
  try {
    const host = new URL(String(urlString || '')).hostname.toLowerCase();
    if (allowedHosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))) return true;
  } catch {}
  const lowerTitle = String(title || '').toLowerCase();
  return Boolean(lowerTitle && allowedHosts.some((host) => new RegExp(`(?:^|[^a-z0-9.-])${escapeRegex(host)}(?:$|[^a-z0-9.-])`, 'i').test(lowerTitle)));
}

function extractDocVersion(urlString, title, officialDocs) {
  const segment = (officialDocs && officialDocs.docPathSegment) || DEFAULT_OFFICIAL_DOCS.docPathSegment;
  const urlMatch = String(urlString || '').match(new RegExp(`${escapeRegex(segment)}(\\d+\\.\\d+)(?:/|$)`, 'i'));
  if (urlMatch && urlMatch[1]) return urlMatch[1];
  const titleMatch = String(title || '').match(TITLE_VERSION_RE);
  return titleMatch && titleMatch[1] ? titleMatch[1] : null;
}

function buildGroundingDirective(currentConfig, { urlFallbackRequired = false } = {}) {
  const docs = resolveOfficialDocs(currentConfig);
  const hosts = extractAllowedHosts(docs);
  const segment = docs.docPathSegment;
  const version = currentConfig && currentConfig.appianVersion ? String(currentConfig.appianVersion).trim() : '';
  const versionPath = version ? `${segment}${version}/` : segment;
  const rules = ['', 'Reglas de búsqueda con googleSearch:'];
  if (urlFallbackRequired) rules.push('- Utiliza la herramienta googleSearch para consultar el recurso indicado en la consulta.');
  if (docs.enabled && docs.restrictToAllowedDomains) {
    if (hosts.length) rules.push(`- Restringe la búsqueda web usando ${hosts.map((h) => `site:${h}`).join(' OR ')}.`);
    if (version) rules.push(docs.fallbackToAnyVersion ? `- Prioriza ${versionPath}; si no existe coincidencia exacta, usa otras versiones bajo ${segment} revisando Old versions.` : `- Prioriza estrictamente páginas bajo ${versionPath}.`);
    else rules.push(`- Prioriza documentación moderna bajo ${segment}.`);
    rules.push('- Si no se encuentran fuentes oficiales confirmadas en los dominios permitidos, indícalo brevemente en spokenSummary sin inventar sintaxis.');
  } else if (docs.enabled) {
    rules.push(`- Prioriza ${hosts.join(', ') || 'la documentación oficial'} (${versionPath}); permite consultar fuentes técnicas abiertas si el tema no está en la documentación oficial.`);
  }
  rules.push('- Responde EXCLUSIVAMENTE con un objeto JSON válido con las claves exactas "spokenSummary" y "codeOutput" (ambas cadenas), sin texto antes ni después ni cercas markdown.');
  return rules;
}

function extractGroundingSources(response, currentConfig) {
  const docs = resolveOfficialDocs(currentConfig);
  const allowedHosts = extractAllowedHosts(docs);
  const chunks = response && response.candidates && response.candidates[0] && response.candidates[0].groundingMetadata && response.candidates[0].groundingMetadata.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const seen = new Set();
  return chunks.reduce((acc, chunk) => {
    const web = chunk && chunk.web;
    const url = sanitizeSourceUrl(web && web.uri);
    if (!url || seen.has(url)) return acc;
    seen.add(url);
    const title = String((web && web.title) || url).trim();
    acc.push({ title, url, isOfficial: isOfficialSource(url, title, allowedHosts), docVersion: extractDocVersion(url, title, docs) });
    return acc;
  }, []);
}

function buildGroundingTrace({ currentConfig, generateConfig, payload, response } = {}) {
  const docs = resolveOfficialDocs(currentConfig);
  const allowedHosts = extractAllowedHosts(docs);
  const safePayload = payload || {};
  const usedTools = Boolean(generateConfig && Array.isArray(generateConfig.tools) && generateConfig.tools.length > 0);
  const preferredVersion = (currentConfig && currentConfig.appianVersion) || 'auto';
  const rawUrl = safePayload.extractedUrl || safePayload.detectedUrl || '';
  const cleanUrl = sanitizeSourceUrl(rawUrl);
  let mode = 'model_only';
  let sources = [];
  if (usedTools) {
    mode = docs.enabled && docs.restrictToAllowedDomains ? 'official_search_restricted' : 'official_search_open';
    sources = extractGroundingSources(response, currentConfig);
  } else if (safePayload.urlExtractionStatus === 'extracted' && cleanUrl && isOfficialSource(cleanUrl, '', allowedHosts)) {
    mode = 'official_url';
    sources = [{ title: cleanUrl, url: cleanUrl, isOfficial: true, docVersion: extractDocVersion(cleanUrl, '', docs) }];
  }
  return { enabled: Boolean(docs.enabled), mode, restrictToAllowedDomains: Boolean(docs.restrictToAllowedDomains), preferredVersion, sources };
}

module.exports = {
  DEFAULT_OFFICIAL_DOCS, resolveOfficialDocs, extractAllowedHosts, sanitizeSourceUrl, hasAppianTriggers,
  shouldUseGoogleSearch, hasSufficientDesignerReference, isOfficialSource, extractDocVersion, buildGroundingDirective, extractGroundingSources, buildGroundingTrace,
};

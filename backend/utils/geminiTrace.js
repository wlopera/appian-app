const { buildGenerateConfig } = require('../services/aiInstructions');
const { buildGroundingTrace } = require('./groundingHelper');

const URL_PATTERN = /https?:\/\/[^\s"'<>)\]]+/gi;
const DEFAULT_TRACE_CONFIG = { enabled: true, maxPartChars: 20000, maxSystemInstructionChars: 12000 };

function stripUrlQueries(text) {
  return String(text || '').replace(URL_PATTERN, (match) => {
    if (!match.includes('?')) return match;
    try {
      const parsed = new URL(match);
      return `${parsed.origin}${parsed.pathname}`;
    } catch {
      return match.split('?')[0];
    }
  });
}

function truncateText(value, maxChars) {
  const sanitized = stripUrlQueries(value);
  const limit = Number(maxChars);
  return limit > 0 && sanitized.length > limit ? sanitized.slice(0, limit) : sanitized;
}

function sanitizeImagePart(part) {
  if (!part.inlineData) return { kind: 'image', mimeType: part.mimeType, bytes: part.bytes, base64Length: part.base64Length };
  const base64 = String(part.inlineData.data || '');
  const mimeType = String(part.inlineData.mimeType || 'application/octet-stream');
  return { kind: 'image', mimeType, bytes: base64 ? Buffer.byteLength(base64, 'base64') : 0, base64Length: base64.length };
}

function sanitizeTraceParts(parts, maxPartChars) {
  if (!Array.isArray(parts)) return [];
  return parts.reduce((acc, part) => {
    if (!part || typeof part !== 'object') return acc;
    if (part.inlineData || part.kind === 'image') acc.push(sanitizeImagePart(part));
    else if (typeof part.text === 'string') {
      const sanitized = stripUrlQueries(part.text);
      const charCount = sanitized.length;
      const limit = Number(maxPartChars) > 0 ? Number(maxPartChars) : charCount;
      const truncated = charCount > limit;
      acc.push({ kind: 'text', text: truncated ? sanitized.slice(0, limit) : sanitized, charCount, truncated });
    }
    return acc;
  }, []);
}

function isTraceEnabled(traceConfig) {
  return (traceConfig || DEFAULT_TRACE_CONFIG).enabled !== false;
}

function buildDebugReferenceTrace(payload = {}) {
  const ref = payload && payload.debugReference;
  if (ref && typeof ref === 'object') {
    return { provided: Boolean(ref.provided), hasUrls: Boolean(ref.hasUrls), hasDesignerText: Boolean(ref.hasDesignerText), extractedChars: Math.max(0, Math.round(Number(ref.extractedChars) || 0)) };
  }
  return { provided: Boolean(payload && payload.mode === 'debug' && payload.debugDocReference), hasUrls: false, hasDesignerText: false, extractedChars: 0 };
}

function buildGeminiTrace({ currentConfig, generateConfig, payload, traceConfig, attempts = 1, durationMs = 0, fromCache = false, response = null }) {
  const cfg = traceConfig || DEFAULT_TRACE_CONFIG;
  if (!isTraceEnabled(cfg)) return null;
  const safeConfig = generateConfig || {};
  const safePayload = payload || {};
  const usedTools = Array.isArray(safeConfig.tools) && safeConfig.tools.length > 0;
  return {
    timestamp: new Date().toISOString(),
    model: currentConfig.aiModel,
    appianVersion: currentConfig.appianVersion || 'auto',
    temperature: typeof safeConfig.temperature === 'number' ? safeConfig.temperature : 0.1,
    mode: safePayload.mode === 'debug' ? 'debug' : 'generate',
    usedAutoTxt: Boolean(safePayload.usedAutoTxt),
    urlExtractionStatus: safePayload.urlExtractionStatus || 'none',
    usedGoogleSearchFallback: Boolean(usedTools && (safePayload.urlFallbackRequired || safePayload.urlExtractionStatus === 'fallback_search')),
    fromCache: Boolean(fromCache),
    attempts: Number(attempts) || 0,
    durationMs: Math.max(0, Math.round(Number(durationMs) || 0)),
    systemInstruction: truncateText(safeConfig.systemInstruction, cfg.maxSystemInstructionChars),
    grounding: buildGroundingTrace({ currentConfig, generateConfig: safeConfig, payload: safePayload, response }),
    debugReference: buildDebugReferenceTrace(safePayload),
    parts: sanitizeTraceParts(safePayload.parts, cfg.maxPartChars),
  };
}

function buildCachedTrace(cachedTrace) {
  if (!cachedTrace) return null;
  return { ...cachedTrace, timestamp: new Date().toISOString(), fromCache: true, attempts: 0, durationMs: 0 };
}

function extractSafeFallbackParts(req) {
  const parts = [];
  const body = (req && req.body) || {};
  const files = (req && req.files) || {};
  if (typeof body.prompt === 'string' && body.prompt.length > 0) parts.push({ text: body.prompt });
  const image = files.imageFile && files.imageFile[0];
  if (image) {
    const bytes = Number(image.size) || (image.buffer ? image.buffer.length : 0);
    parts.push({ kind: 'image', mimeType: String(image.mimetype || 'application/octet-stream'), bytes, base64Length: Math.ceil(bytes / 3) * 4 });
  }
  return parts;
}

function buildErrorTrace({ configModule, payload = null, generateConfig = null, attempts = 0, durationMs = 0, req = null }) {
  const traceConfig = configModule.getTraceConfig();
  if (!isTraceEnabled(traceConfig)) return null;
  const currentConfig = configModule.getConfig();
  if (payload) {
    const resolvedConfig = generateConfig || buildGenerateConfig(currentConfig, payload);
    return buildGeminiTrace({ currentConfig, generateConfig: resolvedConfig, payload, traceConfig, attempts, durationMs, fromCache: false });
  }
  const rawMode = String((req && req.body && req.body.mode) || '').trim().toLowerCase();
  const isDebug = rawMode === 'debug';
  const rawRef = isDebug && req && req.body && typeof req.body.debugDocReference === 'string' ? req.body.debugDocReference.trim() : '';
  const safePayload = { mode: isDebug ? 'debug' : 'generate', debugDocReference: rawRef || null, usedAutoTxt: false, urlExtractionStatus: 'none', urlFallbackRequired: false, parts: extractSafeFallbackParts(req) };
  return buildGeminiTrace({ currentConfig, generateConfig: { systemInstruction: '', temperature: 0.1 }, payload: safePayload, traceConfig, attempts, durationMs, fromCache: false });
}

function buildResponseMeta(payload, trace) {
  const meta = { urlExtractionStatus: (payload && payload.urlExtractionStatus) || 'none' };
  if (trace) meta.geminiTrace = trace;
  return meta;
}

function buildErrorMeta({ configModule, payload = null, trace = null, req = null }) {
  const resolved = trace || buildErrorTrace({ configModule, payload, req });
  return resolved ? buildResponseMeta(payload, resolved) : null;
}

function resolveSuccessMeta(result, payload, configModule) {
  if (result && result.data && result.meta) return result;
  const currentConfig = configModule.getConfig();
  const trace = buildGeminiTrace({
    currentConfig, generateConfig: buildGenerateConfig(currentConfig, payload),
    payload, traceConfig: configModule.getTraceConfig(), attempts: 1, durationMs: 0, fromCache: false,
  });
  return { data: result, meta: buildResponseMeta(payload, trace) };
}

module.exports = {
  stripUrlQueries, sanitizeTraceParts, buildDebugReferenceTrace, buildGeminiTrace,
  buildCachedTrace, buildErrorTrace, buildResponseMeta, buildErrorMeta, resolveSuccessMeta,
};

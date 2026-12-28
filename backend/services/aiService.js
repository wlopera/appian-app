const { GoogleGenAI } = require('@google/genai');
const { buildGenerateConfig, buildRequestContents } = require('./aiInstructions');
const { validateSailOutput } = require('../utils/sailValidator');
const { createPayloadCache, buildPayloadFingerprint } = require('../utils/payloadCache');
const { buildGeminiTrace, buildCachedTrace, buildResponseMeta } = require('../utils/geminiTrace');
const {
  AiProviderError, PROVIDER_ERROR_MESSAGE, MISSING_KEY_MESSAGE,
  backoffMs, toProviderError, withRequestTimeout, shouldDowngradeSearchOnQuota,
} = require('../utils/aiResilience');
const { addLog } = require('../utils/logger');

function stripFences(raw) {
  return String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
}

function extractJsonCandidate(raw) {
  const cleaned = stripFences(raw);
  if (cleaned.startsWith('{') && cleaned.endsWith('}')) return cleaned;
  const fenced = String(raw || '').match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  return start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
}

function parseStructuredResponse(raw, sailConfig) {
  try {
    const parsed = JSON.parse(extractJsonCandidate(raw));
    if (parsed && typeof parsed.spokenSummary === 'string' && typeof parsed.codeOutput === 'string') {
      return validateSailOutput(parsed, sailConfig);
    }
    throw new Error('Campos canónicos ausentes');
  } catch (err) {
    addLog('WARN', 'PARSE_JSON', err.message, String(raw || '').slice(0, 150));
    throw new AiProviderError(0, err.message || PROVIDER_ERROR_MESSAGE, true);
  }
}

const defaultGetClient = (apiKey) => new GoogleGenAI({ apiKey });
const defaultDelay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function buildAttemptConfig(currentConfig, payload, minContentChars, disableSearch) {
  if (!disableSearch) return buildGenerateConfig(currentConfig, payload, { minContentChars });
  const effectiveConfig = { ...currentConfig, officialDocs: { ...(currentConfig.officialDocs || {}), enabled: false } };
  const effectivePayload = { ...payload, urlFallbackRequired: false };
  return buildGenerateConfig(effectiveConfig, effectivePayload, { minContentChars });
}

function unwrapCached(entry, traceEnabled) {
  if (!entry) return null;
  const wrapped = entry.data && entry.meta ? entry : { data: entry, meta: { urlExtractionStatus: 'none' } };
  const urlExtractionStatus = wrapped.meta.urlExtractionStatus || 'none';
  if (!traceEnabled || !wrapped.meta.geminiTrace) return { data: wrapped.data, meta: { urlExtractionStatus } };
  return { data: wrapped.data, meta: { ...wrapped.meta, geminiTrace: buildCachedTrace(wrapped.meta.geminiTrace) } };
}

function formatRequestMeta(cfg, payload) {
  const hasImage = payload.parts.some((p) => p.inlineData) ? 'Sí' : 'No';
  const mode = payload.usedAutoTxt ? 'Auto-TXT' : 'Texto';
  const flow = payload.mode === 'debug' ? 'debug' : 'generate';
  return `Modelo: ${cfg.aiModel} | Appian: ${cfg.appianVersion ? `v${cfg.appianVersion}` : 'auto'} | Temp: 0.1 | Modo: ${mode} | Flujo: ${flow} | URL: ${payload.urlExtractionStatus || 'none'} | Imagen: ${hasImage} | Partes: ${payload.parts.length}`;
}

function canRetryWithoutSearch(error, state, searchDowngraded) {
  console.error('[Gemini API Error]:', error?.status || '', error?.message || error);
  addLog('ERROR', 'GEMINI', error?.message || 'Error en proveedor IA', `Status: ${error?.status || 'N/A'}`);
  if (!shouldDowngradeSearchOnQuota(error, state.generateConfig, searchDowngraded)) return false;
  addLog('WARN', 'GOOGLE_SEARCH', 'Cuota de googleSearch agotada (429); reintentando sin búsqueda web');
  return true;
}

function createAiService(configModule, options = {}) {
  const getClient = options.getClient || defaultGetClient;
  const wait = options.delay || defaultDelay;
  const cache = options.cache === null ? null : (options.cache || createPayloadCache(configModule));
  const aiConfig = configModule.getAiConfig();
  const maxAttempts = aiConfig.retryAttempts + 1;
  const cacheKey = (payload) => buildPayloadFingerprint(payload, configModule.getConfig());
  const traceOf = (payload, st, t0) => buildGeminiTrace({
    currentConfig: st.currentConfig, generateConfig: st.generateConfig, payload,
    traceConfig: configModule.getTraceConfig(), attempts: st.attempts, durationMs: Date.now() - t0, fromCache: false, response: st.response,
  });

  function getCached(payload) {
    const enabled = configModule.getTraceConfig().enabled !== false;
    const cached = cache ? unwrapCached(cache.get(cacheKey(payload)), enabled) : null;
    if (cached) addLog('INFO', 'CACHE', 'Respuesta servida desde caché local (0 cuota consumida)');
    return cached;
  }

  async function singleAttempt(payload, state, { disableSearch = false } = {}) {
    state.currentConfig = configModule.getConfig();
    state.generateConfig = buildAttemptConfig(state.currentConfig, payload, configModule.getUrlExtractionConfig().minContentChars, disableSearch);
    state.response = null;
    const apiKey = configModule.getApiKey();
    if (!apiKey) throw new AiProviderError(configModule.getAiConfig().providerUnavailableStatus, MISSING_KEY_MESSAGE);
    const meta = formatRequestMeta(state.currentConfig, payload);
    addLog('INFO', 'GEMINI_REQ', 'Enviando petición a Gemini', meta);
    if (Array.isArray(state.generateConfig.tools) && state.generateConfig.tools.length > 0) addLog('INFO', 'GOOGLE_SEARCH', payload.urlFallbackRequired ? 'Activando fallback googleSearch en Gemini' : 'Activando grounding googleSearch en Gemini', meta);
    state.attempts += 1;
    const response = await withRequestTimeout((abortSignal) => getClient(apiKey).models.generateContent({
      model: state.currentConfig.aiModel,
      contents: buildRequestContents(payload),
      config: abortSignal ? { ...state.generateConfig, abortSignal } : state.generateConfig,
    }), aiConfig.requestTimeoutMs);
    state.response = response;
    return parseStructuredResponse(response && response.text, configModule.getSailConfig());
  }

  async function generate(payload, { skipCacheLookup = false, cachePayload = null, withMeta = false } = {}) {
    const keySource = cachePayload || payload;
    const cached = !skipCacheLookup ? getCached(keySource) : null;
    if (cached) return withMeta ? cached : cached.data;
    const key = cacheKey(keySource);
    const startedAt = Date.now();
    const state = { attempts: 0, currentConfig: configModule.getConfig(), generateConfig: null };
    let searchDowngraded = false;
    let lastError;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const data = await singleAttempt(payload, state, { disableSearch: searchDowngraded });
        const meta = buildResponseMeta(payload, traceOf(payload, state, startedAt));
        if (cache) cache.set(key, { data, meta });
        return withMeta ? { data, meta } : data;
      } catch (error) {
        if (canRetryWithoutSearch(error, state, searchDowngraded)) {
          searchDowngraded = true;
          attempt -= 1;
          continue;
        }
        lastError = toProviderError(error, aiConfig);
        if (!lastError.retryable) break;
        if (attempt < maxAttempts - 1) await wait(backoffMs(aiConfig, attempt));
      }
    }
    lastError.trace = traceOf(payload, state, startedAt);
    throw lastError;
  }

  return { generate, getCached, cache };
}

module.exports = { createAiService, AiProviderError, parseStructuredResponse, PROVIDER_ERROR_MESSAGE };

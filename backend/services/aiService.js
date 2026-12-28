const { GoogleGenAI } = require('@google/genai');
const { buildGenerateConfig } = require('./aiInstructions');
const { validateSailOutput } = require('../utils/sailValidator');
const { createPayloadCache, buildPayloadFingerprint } = require('../utils/payloadCache');
const { addLog } = require('../utils/logger');

const PROVIDER_ERROR_MESSAGE = 'No se pudo obtener una respuesta válida del proveedor de IA.';
const MISSING_KEY_MESSAGE = 'No hay una clave de API de Gemini disponible.';

class AiProviderError extends Error {
  constructor(httpStatus, message, retryable = false) {
    super(message);
    this.name = 'AiProviderError';
    this.httpStatus = httpStatus;
    this.retryable = retryable;
  }
}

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

function backoffMs(aiConfig, attempt) {
  const scaled = aiConfig.retryBackoffMs * ((aiConfig.retryBackoffFactor || 1) ** attempt);
  return Math.min(scaled, aiConfig.maxRetryBackoffMs);
}

function toProviderError(error, aiConfig) {
  if (error instanceof AiProviderError) {
    const fallback = error.retryable ? aiConfig.providerErrorStatus : aiConfig.providerUnavailableStatus;
    return new AiProviderError(error.httpStatus > 0 ? error.httpStatus : fallback, error.message, error.retryable);
  }
  if (error && (error.status === 401 || error.status === 403 || error.status === 429)) {
    return new AiProviderError(aiConfig.providerUnavailableStatus, PROVIDER_ERROR_MESSAGE, false);
  }
  return new AiProviderError(aiConfig.providerErrorStatus, PROVIDER_ERROR_MESSAGE, true);
}

function unwrapCached(entry) {
  if (!entry) return null;
  if (entry.data && entry.meta) return entry;
  return { data: entry, meta: { urlExtractionStatus: 'none' } };
}

function formatRequestMeta(currentConfig, payload) {
  const hasImage = payload.parts.some((p) => p.inlineData);
  return [
    `Modelo: ${currentConfig.aiModel}`,
    `Appian: v${currentConfig.appianVersion}`,
    'Temp: 0.1',
    `Modo: ${payload.usedAutoTxt ? 'Auto-TXT' : 'Texto'}`,
    `Flujo: ${payload.mode === 'debug' ? 'debug' : 'generate'}`,
    `URL: ${payload.urlExtractionStatus || 'none'}`,
    `Imagen: ${hasImage ? 'Sí' : 'No'}`,
    `Partes: ${payload.parts.length}`,
  ].join(' | ');
}

function createAiService(configModule, options = {}) {
  const getClient = options.getClient || defaultGetClient;
  const wait = options.delay || defaultDelay;
  const cache = options.cache === null ? null : (options.cache || createPayloadCache(configModule));
  const aiConfig = configModule.getAiConfig();
  const maxAttempts = aiConfig.retryAttempts + 1;

  function cacheKey(payload) {
    return buildPayloadFingerprint(payload, configModule.getConfig());
  }

  function getCached(payload) {
    const cached = cache ? unwrapCached(cache.get(cacheKey(payload))) : null;
    if (cached) addLog('INFO', 'CACHE', 'Respuesta servida desde caché local (0 cuota consumida)');
    return cached;
  }

  async function singleAttempt(payload) {
    const apiKey = configModule.getApiKey();
    if (!apiKey) throw new AiProviderError(configModule.getAiConfig().providerUnavailableStatus, MISSING_KEY_MESSAGE);
    const currentConfig = configModule.getConfig();
    const meta = formatRequestMeta(currentConfig, payload);
    addLog('INFO', 'GEMINI_REQ', 'Enviando petición a Gemini', meta);
    if (payload.urlFallbackRequired) {
      addLog('INFO', 'GOOGLE_SEARCH', 'Activando fallback googleSearch en Gemini', meta);
    }
    const response = await getClient(apiKey).models.generateContent({
      model: currentConfig.aiModel,
      contents: payload.parts,
      config: buildGenerateConfig(currentConfig, payload),
    });
    return parseStructuredResponse(response && response.text, configModule.getSailConfig());
  }

  async function generate(payload, { skipCacheLookup = false, cachePayload = null } = {}) {
    const keySource = cachePayload || payload;
    if (!skipCacheLookup) {
      const cached = getCached(keySource);
      if (cached) return cached.data;
    }
    const key = cacheKey(keySource);
    let lastError;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const result = await singleAttempt(payload);
        if (cache) cache.set(key, { data: result, meta: { urlExtractionStatus: payload.urlExtractionStatus || 'none' } });
        return result;
      } catch (error) {
        console.error('[Gemini API Error]:', error?.status || '', error?.message || error);
        addLog('ERROR', 'GEMINI', error?.message || 'Error en proveedor IA', `Status: ${error?.status || 'N/A'}`);
        lastError = toProviderError(error, aiConfig);
        if (!lastError.retryable) break;
        if (attempt < maxAttempts - 1) await wait(backoffMs(aiConfig, attempt));
      }
    }
    throw lastError;
  }

  return { generate, getCached, cache };
}

module.exports = { createAiService, AiProviderError, parseStructuredResponse, PROVIDER_ERROR_MESSAGE };

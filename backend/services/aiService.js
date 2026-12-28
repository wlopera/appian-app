const { GoogleGenAI } = require('@google/genai');
const { buildSystemInstruction, RESPONSE_JSON_SCHEMA } = require('./aiInstructions');
const { validateSailOutput } = require('../utils/sailValidator');
const { createPayloadCache, computeFingerprint } = require('../utils/payloadCache');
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
  return String(raw || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}

function parseStructuredResponse(raw, sailConfig) {
  try {
    const parsed = JSON.parse(stripFences(raw));
    if (parsed && typeof parsed.spokenSummary === 'string'
      && typeof parsed.codeOutput === 'string') {
      return validateSailOutput(parsed, sailConfig);
    }
    throw new Error('Campos canónicos ausentes');
  } catch (err) {
    addLog('WARN', 'PARSE_JSON', err.message, String(raw || '').slice(0, 150));
    throw new AiProviderError(0, err.message || PROVIDER_ERROR_MESSAGE, true);
  }
}

function defaultGetClient(apiKey) {
  return new GoogleGenAI({ apiKey });
}

function defaultDelay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function backoffMs(aiConfig, attempt) {
  const factor = aiConfig.retryBackoffFactor || 1;
  const scaled = aiConfig.retryBackoffMs * (factor ** attempt);
  return Math.min(scaled, aiConfig.maxRetryBackoffMs);
}

function toProviderError(error, aiConfig) {
  if (error instanceof AiProviderError) {
    const status = error.httpStatus > 0
      ? error.httpStatus
      : (error.retryable ? aiConfig.providerErrorStatus : aiConfig.providerUnavailableStatus);
    return new AiProviderError(status, error.message, error.retryable);
  }
  if (error && (error.status === 401 || error.status === 403 || error.status === 429)) {
    return new AiProviderError(aiConfig.providerUnavailableStatus, PROVIDER_ERROR_MESSAGE, false);
  }
  return new AiProviderError(aiConfig.providerErrorStatus, PROVIDER_ERROR_MESSAGE, true);
}

function formatRequestMeta(currentConfig, payload) {
  const hasImage = payload.parts.some((p) => p.inlineData);
  return [
    `Modelo: ${currentConfig.aiModel}`,
    `Appian: v${currentConfig.appianVersion}`,
    'Temp: 0.1',
    `Modo: ${payload.usedAutoTxt ? 'Auto-TXT' : 'Texto'}`,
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
    const { aiModel, appianVersion } = configModule.getConfig();
    return computeFingerprint({ aiModel, appianVersion, parts: payload.parts });
  }

  function getCached(payload) {
    const cached = cache ? cache.get(cacheKey(payload)) : null;
    if (cached) addLog('INFO', 'CACHE', 'Respuesta servida desde caché local (0 cuota consumida)');
    return cached;
  }

  async function singleAttempt(payload) {
    const apiKey = configModule.getApiKey();
    if (!apiKey) throw new AiProviderError(configModule.getAiConfig().providerUnavailableStatus, MISSING_KEY_MESSAGE);
    const currentConfig = configModule.getConfig();
    const client = getClient(apiKey);
    addLog('INFO', 'GEMINI_REQ', 'Enviando petición a Gemini', formatRequestMeta(currentConfig, payload));

    const response = await client.models.generateContent({
      model: currentConfig.aiModel,
      contents: payload.parts,
      config: {
        systemInstruction: buildSystemInstruction(currentConfig.appianVersion),
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseJsonSchema: RESPONSE_JSON_SCHEMA,
      },
    });
    return parseStructuredResponse(response && response.text, configModule.getSailConfig());
  }

  async function generate(payload, { skipCacheLookup = false } = {}) {
    if (!skipCacheLookup) {
      const cached = getCached(payload);
      if (cached) return cached;
    }
    const key = cacheKey(payload);
    let lastError;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const result = await singleAttempt(payload);
        if (cache) cache.set(key, result);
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

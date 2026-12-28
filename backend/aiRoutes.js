const express = require('express');
const { createUpload } = require('./middlewares/upload');
const { extractUrlContent } = require('./services/urlExtractor');
const { processDebugReference } = require('./utils/debugReferenceProcessor');
const {
  normalizePayload, attachUrlExtraction, attachDebugReference, URL_EXTRACTION_STATUS, PayloadError,
} = require('./utils/payloadNormalizer');
const { PROVIDER_ERROR_MESSAGE } = require('./services/aiService');
const { buildErrorMeta, resolveSuccessMeta } = require('./utils/geminiTrace');
const { addLog, getLogs, clearLogs, formatUrlForLog } = require('./utils/logger');

function handleProcessError(res, error, context = {}) {
  if (error instanceof PayloadError || (error && error.name === 'MulterError')) {
    addLog('WARN', 'PAYLOAD', error.message);
    const meta = context.configModule ? buildErrorMeta({ configModule: context.configModule, payload: context.payload, req: context.req }) : null;
    return res.status(400).json({ status: 'invalid_request', message: error.message, ...(meta ? { meta } : {}) });
  }
  if (error && error.name === 'AiProviderError') {
    addLog('ERROR', 'GEMINI', error.message, `HTTP ${error.httpStatus}`);
    const meta = context.configModule ? buildErrorMeta({ configModule: context.configModule, payload: context.payload, trace: error.trace || null, req: context.req }) : null;
    return res.status(error.httpStatus).json({ status: 'provider_error', message: error.publicMessage || PROVIDER_ERROR_MESSAGE, ...(meta ? { meta } : {}) });
  }
  addLog('ERROR', 'SERVER', error.message || 'Error interno del servidor');
  return res.status(500).json({ status: 'internal_error', message: 'Error interno del servidor.' });
}

function normalizeCachedResult(cached) {
  if (cached && cached.data && cached.meta) return cached;
  return { data: cached, meta: { urlExtractionStatus: URL_EXTRACTION_STATUS.NONE } };
}

function buildSuccessDetail(payload, enriched) {
  const parts = [];
  if (payload.mode === 'debug') parts.push('Debug');
  if (payload.usedAutoTxt) parts.push('Auto-TXT');
  if (enriched.urlExtractionStatus && enriched.urlExtractionStatus !== URL_EXTRACTION_STATUS.NONE) {
    parts.push(`URL:${enriched.urlExtractionStatus}`);
  }
  return parts.length ? parts.join(' | ') : null;
}

function logUrlExtraction(safeUrl, enriched, extraction) {
  const status = enriched.urlExtractionStatus;
  if (status === URL_EXTRACTION_STATUS.EXTRACTED) {
    const length = extraction && extraction.content ? extraction.content.length : 0;
    addLog('INFO', 'URL_EXTRACT', `Contenido URL extraído (${length} chars)`, safeUrl);
    return;
  }
  const reason = (extraction && extraction.reason) || 'unknown';
  if (status === URL_EXTRACTION_STATUS.FAILED) {
    addLog('WARN', 'URL_EXTRACT', `URL bloqueada por política anti-SSRF (${reason})`, safeUrl);
    return;
  }
  addLog('WARN', 'URL_EXTRACT', `Extracción URL falló (${reason}); se activará fallback googleSearch`, safeUrl);
}

async function resolveUrlContext(payload, configModule, urlExtractor) {
  if (!payload.detectedUrl) return payload;
  const safeUrl = formatUrlForLog(payload.detectedUrl);
  let extraction;
  try {
    extraction = await urlExtractor(payload.detectedUrl, {
      config: configModule.getUrlExtractionConfig(),
    });
  } catch (error) {
    extraction = { ok: false, blocked: false, reason: error.message || 'extractor_error' };
  }
  const enriched = attachUrlExtraction(payload, extraction);
  logUrlExtraction(safeUrl, enriched, extraction);
  return enriched;
}

async function resolveDebugReference(payload, rawPrompt, configModule, urlExtractor, debugRefProcessor) {
  if (payload.mode !== 'debug' || !payload.debugDocReference) return payload;
  try {
    const refResult = await debugRefProcessor(payload.debugDocReference, {
      prompt: rawPrompt,
      config: configModule.getUrlExtractionConfig(),
      extractUrl: urlExtractor,
    });
    const enriched = attachDebugReference(payload, refResult);
    const chars = (enriched.debugReference && enriched.debugReference.extractedChars) || 0;
    addLog('INFO', 'DEBUG_REF', `Referencia debug procesada (${chars} chars)`, `URL:${enriched.urlExtractionStatus}`);
    return enriched;
  } catch (error) {
    addLog('WARN', 'DEBUG_REF', `Error procesando referencia debug (${error.message || 'unknown'})`);
    return payload;
  }
}

function sendCachedResponse(res, payload, rawCached, rateLimiter) {
  const cached = normalizeCachedResult(rawCached);
  return res.json({
    status: 'success',
    data: { ...cached.data, usedAutoTxt: payload.usedAutoTxt },
    meta: cached.meta,
    rateLimit: rateLimiter.getStatus(),
  });
}

function createProcessHandler({ configModule, rateLimiter, aiService, urlExtractor, debugReferenceProcessor }) {
  return async (req, res) => {
    let activePayload = null;
    try {
      const payload = normalizePayload(req, configModule);
      activePayload = payload;
      const rawCached = aiService.getCached ? aiService.getCached(payload) : null;
      if (rawCached) return sendCachedResponse(res, payload, rawCached, rateLimiter);
      const quota = rateLimiter.consume();
      if (!quota.allowed) return rateLimiter.sendRateLimited(res, quota.rateLimit, buildErrorMeta({ configModule, payload }));
      const withUrl = await resolveUrlContext(payload, configModule, urlExtractor);
      const enriched = await resolveDebugReference(withUrl, (req.body && req.body.prompt) || '', configModule, urlExtractor, debugReferenceProcessor);
      activePayload = enriched;
      const rawResult = await aiService.generate(enriched, { skipCacheLookup: true, cachePayload: payload, withMeta: true });
      const { data, meta } = resolveSuccessMeta(rawResult, enriched, configModule);
      addLog('INFO', 'API', 'Consulta procesada exitosamente', buildSuccessDetail(payload, enriched));
      return res.json({ status: 'success', data: { ...data, usedAutoTxt: payload.usedAutoTxt }, meta, rateLimit: quota.rateLimit });
    } catch (error) {
      return handleProcessError(res, error, { req, payload: activePayload, configModule });
    }
  };
}

function createAiRoutes({ configModule, rateLimiter, aiService, urlExtractor = extractUrlContent, debugReferenceProcessor = processDebugReference }) {
  const router = express.Router();
  const upload = createUpload(configModule);

  router.get('/api/logs', (_req, res) => res.json({ logs: getLogs() }));
  router.delete('/api/logs', (_req, res) => { clearLogs(); res.json({ ok: true }); });
  router.get('/api/config', (_req, res) => res.json(configModule.getConfig()));

  router.put('/api/config', (req, res) => {
    try {
      const updated = configModule.updateConfig(req.body);
      addLog('INFO', 'CONFIG', `Ajustes guardados (Modelo: ${updated.aiModel}, Appian: ${updated.appianVersion || 'auto'})`);
      return res.json(updated);
    } catch (error) {
      addLog('WARN', 'CONFIG', error.message);
      return res.status(400).json({ status: 'invalid_config', message: error.message });
    }
  });

  router.get('/api/rate-status', (_req, res) => res.json(rateLimiter.getStatus()));
  router.post('/api/process', upload, createProcessHandler({ configModule, rateLimiter, aiService, urlExtractor, debugReferenceProcessor }));

  return router;
}

module.exports = { createAiRoutes };

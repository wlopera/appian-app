const express = require('express');
const { createUpload } = require('./middlewares/upload');
const { normalizePayload, PayloadError } = require('./utils/payloadNormalizer');
const { PROVIDER_ERROR_MESSAGE } = require('./services/aiService');
const { addLog, getLogs, clearLogs } = require('./utils/logger');

function handleProcessError(res, error) {
  if (error instanceof PayloadError || (error && error.name === 'MulterError')) {
    addLog('WARN', 'PAYLOAD', error.message);
    return res.status(400).json({ status: 'invalid_request', message: error.message });
  }
  if (error && error.name === 'AiProviderError') {
    addLog('ERROR', 'GEMINI', error.message, `HTTP ${error.httpStatus}`);
    return res.status(error.httpStatus).json({ status: 'provider_error', message: PROVIDER_ERROR_MESSAGE });
  }
  addLog('ERROR', 'SERVER', error.message || 'Error interno del servidor');
  return res.status(500).json({ status: 'internal_error', message: 'Error interno del servidor.' });
}

function createAiRoutes({ configModule, rateLimiter, aiService }) {
  const router = express.Router();
  const upload = createUpload(configModule);

  router.get('/api/logs', (_req, res) => res.json({ logs: getLogs() }));
  router.delete('/api/logs', (_req, res) => { clearLogs(); res.json({ ok: true }); });

  router.get('/api/config', (req, res) => {
    res.json(configModule.getConfig());
  });

  router.put('/api/config', (req, res) => {
    try {
      const updated = configModule.updateConfig(req.body);
      addLog('INFO', 'CONFIG', `Ajustes guardados (Modelo: ${updated.aiModel}, Appian: ${updated.appianVersion})`);
      return res.json(updated);
    } catch (error) {
      addLog('WARN', 'CONFIG', error.message);
      return res.status(400).json({ status: 'invalid_config', message: error.message });
    }
  });

  router.get('/api/rate-status', (req, res) => {
    res.json(rateLimiter.getStatus());
  });

  router.post('/api/process', upload, async (req, res) => {
    try {
      const payload = normalizePayload(req, configModule);
      const cached = aiService.getCached ? aiService.getCached(payload) : null;
      if (cached) {
        return res.json({ status: 'success', data: { ...cached, usedAutoTxt: payload.usedAutoTxt }, rateLimit: rateLimiter.getStatus() });
      }
      const quota = rateLimiter.consume();
      if (!quota.allowed) return rateLimiter.sendRateLimited(res, quota.rateLimit);
      const data = await aiService.generate(payload, { skipCacheLookup: true });
      addLog('INFO', 'API', 'Consulta procesada exitosamente', payload.usedAutoTxt ? 'Auto-TXT' : null);
      return res.json({ status: 'success', data: { ...data, usedAutoTxt: payload.usedAutoTxt }, rateLimit: quota.rateLimit });
    } catch (error) {
      return handleProcessError(res, error);
    }
  });

  return router;
}

module.exports = { createAiRoutes };

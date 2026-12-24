const express = require('express');
const { createUpload } = require('./middlewares/upload');
const { normalizePayload, PayloadError } = require('./utils/payloadNormalizer');
const { PROVIDER_ERROR_MESSAGE } = require('./services/aiService');

function createAiRoutes({ configModule, rateLimiter, aiService }) {
  const router = express.Router();
  const upload = createUpload(configModule);

  router.get('/api/config', (req, res) => {
    res.json(configModule.getConfig());
  });

  router.put('/api/config', (req, res) => {
    try {
      return res.json(configModule.updateConfig(req.body));
    } catch (error) {
      return res.status(400).json({ status: 'invalid_config', message: error.message });
    }
  });

  router.get('/api/rate-status', (req, res) => {
    res.json(rateLimiter.getStatus());
  });

  router.post('/api/process', rateLimiter.middleware, upload, async (req, res) => {
    try {
      const payload = normalizePayload(req, configModule);
      const data = await aiService.generate(payload);
      return res.json({
        status: 'success',
        data: { ...data, usedAutoTxt: payload.usedAutoTxt },
        rateLimit: req.rateLimit,
      });
    } catch (error) {
      if (error instanceof PayloadError || (error && error.name === 'MulterError')) {
        return res.status(400).json({ status: 'invalid_request', message: error.message });
      }
      if (error && error.name === 'AiProviderError') {
        return res.status(error.httpStatus).json({
          status: 'provider_error',
          message: PROVIDER_ERROR_MESSAGE,
        });
      }
      return res.status(500).json({ status: 'internal_error', message: 'Error interno del servidor.' });
    }
  });

  return router;
}

module.exports = { createAiRoutes };

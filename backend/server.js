const express = require('express');
const { ConfigModule } = require('./config/configModule');
const { createRateLimiter } = require('./middlewares/rateLimiter');
const { createAiService } = require('./services/aiService');
const { createAiRoutes } = require('./aiRoutes');

function createApp(options = {}) {
  const configModule = options.configModule || new ConfigModule(options.config);
  const rateLimiter = options.rateLimiter || createRateLimiter(configModule, options.clock);
  const aiService = options.aiService || createAiService(configModule, options.aiServiceOptions);
  const app = express();

  app.use(express.json({ limit: configModule.getJsonBodyLimit() }));
  app.use(createAiRoutes({
    configModule,
    rateLimiter,
    aiService,
    urlExtractor: options.urlExtractor,
    debugReferenceProcessor: options.debugReferenceProcessor,
  }));

  app.use((error, req, res, next) => {
    if (error && error.name === 'MulterError') {
      return res.status(400).json({ status: 'invalid_request', message: error.message });
    }
    if (error && (error.type === 'entity.parse.failed' || error.type === 'entity.too.large')) {
      return res.status(400).json({ status: 'invalid_request', message: error.message });
    }
    return res.status(500).json({ status: 'internal_error', message: 'Error interno del servidor.' });
  });

  return { app, configModule, rateLimiter };
}

if (require.main === module) {
  const { app, configModule } = createApp();
  try {
    app.listen(configModule.getPort(), () => {
      console.log(`Servidor activo en puerto ${configModule.getPort()}`);
    });
  } catch (error) {
    console.error(`No se pudo iniciar el servidor: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { createApp };

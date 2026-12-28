const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ConfigModule } = require('../../config/configModule');
const { createApp } = require('../../server');

const SOURCE_CONFIG = path.join(__dirname, '..', '..', 'config', 'appConfig.json');
const CANONICAL_KEYS = [
  'appianVersion',
  'maxRequestsPerMinute',
  'autoTxtLineThreshold',
  'aiModel',
  'apiKeyOverride',
  'ttsRate',
  'officialDocs',
];

function createFixture(options = {}) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'appian-fase1-'));
  const configPath = path.join(tempDir, 'appConfig.json');
  const secretsPath = path.join(tempDir, '.secrets.json');
  fs.copyFileSync(SOURCE_CONFIG, configPath);
  const configModule = new ConfigModule({ configPath, secretsPath });
  const { app, rateLimiter } = createApp({
    configModule,
    clock: options.clock,
    aiService: options.aiService,
    aiServiceOptions: options.aiServiceOptions,
    urlExtractor: options.urlExtractor,
    debugReferenceProcessor: options.debugReferenceProcessor,
  });
  return {
    configPath,
    secretsPath,
    configModule,
    rateLimiter,
    app,
    cleanup: () => fs.rmSync(tempDir, { recursive: true, force: true }),
  };
}

async function startServer(app) {
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

module.exports = { CANONICAL_KEYS, SOURCE_CONFIG, createFixture, startServer };

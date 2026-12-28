const fs = require('node:fs');
const path = require('node:path');
const { DEFAULT_OFFICIAL_DOCS, validateConfigPatch } = require('./configValidator');

class ConfigModule {
  constructor(options = {}) {
    this.configPath = options.configPath
      || process.env.APPCONFIG_PATH
      || path.join(__dirname, 'appConfig.json');
    this.secretsPath = options.secretsPath
      || process.env.APP_SECRETS_PATH
      || path.join(__dirname, '.secrets.json');
    this.settings = this.readJson(this.configPath);
  }

  readJson(filePath) {
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (error) {
      throw new Error(`No se pudo leer la configuración: ${error.message}`);
    }
  }

  writeJson(filePath, data) {
    try {
      fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    } catch (error) {
      throw new Error(`No se pudo guardar la configuración: ${error.message}`);
    }
  }

  getOfficialDocsConfig() {
    const raw = this.settings.officialDocs;
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    return {
      enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_OFFICIAL_DOCS.enabled,
      restrictToAllowedDomains: typeof src.restrictToAllowedDomains === 'boolean'
        ? src.restrictToAllowedDomains : DEFAULT_OFFICIAL_DOCS.restrictToAllowedDomains,
      allowedDomains: Array.isArray(src.allowedDomains)
        ? [...src.allowedDomains] : [...DEFAULT_OFFICIAL_DOCS.allowedDomains],
      docPathSegment: typeof src.docPathSegment === 'string' && src.docPathSegment.trim()
        ? src.docPathSegment.trim() : DEFAULT_OFFICIAL_DOCS.docPathSegment,
      fallbackToAnyVersion: typeof src.fallbackToAnyVersion === 'boolean'
        ? src.fallbackToAnyVersion : DEFAULT_OFFICIAL_DOCS.fallbackToAnyVersion,
    };
  }

  getConfig() {
    const version = typeof this.settings.appianVersion === 'string'
      ? this.settings.appianVersion.trim()
      : '';
    return {
      appianVersion: version || null,
      maxRequestsPerMinute: this.settings.maxRequestsPerMinute,
      autoTxtLineThreshold: this.settings.autoTxtLineThreshold,
      aiModel: this.settings.aiModel,
      apiKeyOverride: null,
      ttsRate: this.settings.ttsRate,
      officialDocs: this.getOfficialDocsConfig(),
    };
  }

  getRateLimitWindowSeconds() {
    return this.settings.rateLimitWindowSeconds;
  }

  getJsonBodyLimit() {
    return this.settings.jsonBodyLimit;
  }

  getUploadsConfig() {
    return this.settings.uploads;
  }

  getAiConfig() {
    return this.settings.ai;
  }

  getCacheConfig() {
    return this.settings.cache;
  }

  getSailConfig() {
    return this.settings.sail;
  }

  getTraceConfig() {
    return this.settings.trace || {
      enabled: true,
      maxPartChars: 20000,
      maxSystemInstructionChars: 12000,
    };
  }

  getUrlExtractionConfig() {
    return {
      timeoutMs: this.settings.urlFetchTimeoutMs,
      maxBytes: this.settings.urlMaxBytes,
      maxChars: this.settings.urlMaxChars,
      maxRedirects: this.settings.urlMaxRedirects,
      minContentChars: this.settings.urlMinContentChars,
      allowedContentTypes: this.settings.urlAllowedContentTypes,
      officialDocs: this.getOfficialDocsConfig(),
    };
  }

  getPort() {
    return Number(process.env.PORT) || this.settings.port;
  }

  getApiKey() {
    if (!fs.existsSync(this.secretsPath)) return process.env.GEMINI_API_KEY || null;
    const secrets = this.readJson(this.secretsPath);
    return secrets.apiKeyOverride || process.env.GEMINI_API_KEY || null;
  }

  updateConfig(partialData) {
    const patch = validateConfigPatch(partialData, this.settings);
    const { apiKeyOverride, ...canonicalPatch } = patch;
    const next = { ...this.settings, ...canonicalPatch, apiKeyOverride: null };
    this.writeJson(this.configPath, next);
    if (apiKeyOverride !== undefined) this.saveSecret(apiKeyOverride);
    this.settings = this.readJson(this.configPath);
    return this.getConfig();
  }

  saveSecret(value) {
    try {
      if (value === null) {
        if (fs.existsSync(this.secretsPath)) fs.unlinkSync(this.secretsPath);
        return;
      }
      this.writeJson(this.secretsPath, { apiKeyOverride: value });
      try { fs.chmodSync(this.secretsPath, 0o600); } catch { }
    } catch (error) {
      throw new Error(`No se pudo actualizar la clave de API: ${error.message}`);
    }
  }
}

module.exports = { ConfigModule };

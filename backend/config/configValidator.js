const CANONICAL_KEYS = Object.freeze([
  'appianVersion',
  'maxRequestsPerMinute',
  'autoTxtLineThreshold',
  'aiModel',
  'apiKeyOverride',
  'ttsRate',
]);

function validateInteger(value, min, max, name) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} debe ser un entero entre ${min} y ${max}.`);
  }
  return value;
}

function validateRate(value, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(`ttsRate debe ser un número entre ${min} y ${max}.`);
  }
  return value;
}

function validateText(value, maxLength, name) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maxLength) {
    throw new Error(`${name} debe ser una cadena no vacía de máximo ${maxLength} caracteres.`);
  }
  return value.trim();
}

function validateApiKey(value, maxLength) {
  if (value === null || value === '') return null;
  return validateText(value, maxLength, 'apiKeyOverride');
}

function buildValidators(bounds) {
  return {
    appianVersion: (v) => validateText(v, bounds.appianVersionMaxLength || 20, 'appianVersion'),
    maxRequestsPerMinute: (v) => validateInteger(
      v, bounds.minRequestsPerMinute, bounds.maxRequestsPerMinute, 'maxRequestsPerMinute',
    ),
    autoTxtLineThreshold: (v) => validateInteger(
      v, bounds.minAutoTxtLineThreshold, bounds.maxAutoTxtLineThreshold, 'autoTxtLineThreshold',
    ),
    ttsRate: (v) => validateRate(v, bounds.minTtsRate, bounds.maxTtsRate),
    aiModel: (v) => validateText(v, bounds.aiModelMaxLength, 'aiModel'),
    apiKeyOverride: (v) => validateApiKey(v, bounds.apiKeyMaxLength),
  };
}

function validateConfigPatch(partialData, settings) {
  if (!partialData || typeof partialData !== 'object' || Array.isArray(partialData)) {
    throw new Error('La configuración debe ser un objeto JSON.');
  }
  const unknown = Object.keys(partialData).filter((key) => !CANONICAL_KEYS.includes(key));
  if (unknown.length > 0) throw new Error(`Parámetros no permitidos: ${unknown.join(', ')}.`);
  const validators = buildValidators(settings.validation);
  const patch = {};
  for (const key of CANONICAL_KEYS) {
    if (key in partialData) patch[key] = validators[key](partialData[key]);
  }
  return patch;
}

module.exports = { CANONICAL_KEYS, validateConfigPatch };

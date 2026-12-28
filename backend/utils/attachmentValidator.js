const PAYLOAD_MODES = {
  GENERATE: 'generate',
  DEBUG: 'debug',
};

class PayloadError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PayloadError';
    this.httpStatus = 400;
  }
}

function validatePrompt(prompt, uploadsConfig) {
  if (typeof prompt !== 'string' || prompt.trim().length === 0) {
    throw new PayloadError('El campo prompt es requerido.');
  }
  const size = Buffer.byteLength(prompt, 'utf8');
  if (size > uploadsConfig.maxTextBytes) {
    throw new PayloadError('El prompt supera el tamaño máximo permitido.');
  }
  return prompt;
}

function validateMode(mode) {
  if (mode === undefined || mode === null || mode === '') {
    return PAYLOAD_MODES.GENERATE;
  }
  if (typeof mode !== 'string') {
    throw new PayloadError('El campo mode debe ser "generate" o "debug".');
  }
  const normalized = mode.trim().toLowerCase();
  if (normalized !== PAYLOAD_MODES.GENERATE && normalized !== PAYLOAD_MODES.DEBUG) {
    throw new PayloadError('El campo mode debe ser "generate" o "debug".');
  }
  return normalized;
}

function validatePreviousCode(previousCode, mode, uploadsConfig) {
  if (mode !== PAYLOAD_MODES.DEBUG) return null;
  if (typeof previousCode !== 'string' || previousCode.trim().length === 0) {
    throw new PayloadError('El campo previousCode es requerido en modo debug.');
  }
  if (Buffer.byteLength(previousCode, 'utf8') > uploadsConfig.maxTextBytes) {
    throw new PayloadError('El campo previousCode supera el tamaño máximo permitido.');
  }
  return previousCode;
}

function validateAttachment(file, uploadsConfig, kind) {
  const allowed = kind === 'image'
    ? uploadsConfig.allowedImageMimeTypes
    : uploadsConfig.allowedTextMimeTypes;
  const maxBytes = kind === 'image'
    ? uploadsConfig.maxImageBytes
    : uploadsConfig.maxFileBytes;
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new PayloadError(`El archivo ${kind} es inválido.`);
  }
  if (!allowed.includes(file.mimetype)) {
    throw new PayloadError(`Tipo de archivo ${kind} no permitido.`);
  }
  if (file.size > maxBytes || file.buffer.length > maxBytes) {
    throw new PayloadError(`El archivo ${kind} supera el tamaño máximo permitido.`);
  }
  return file;
}

module.exports = {
  PAYLOAD_MODES,
  PayloadError,
  validatePrompt,
  validateMode,
  validatePreviousCode,
  validateAttachment,
};

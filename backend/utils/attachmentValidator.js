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

module.exports = { PayloadError, validatePrompt, validateAttachment };

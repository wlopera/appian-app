const { PayloadError, validatePrompt, validateAttachment } = require('./attachmentValidator');

function countLines(text) {
  return text.split(/\r\n|\r|\n/).length;
}

function parseManualFlag(value) {
  return value === true || value === 'true' || value === '1';
}

function packAutoTxt(text, uploadsConfig) {
  return {
    filename: uploadsConfig.autoTxtFilename,
    mimetype: uploadsConfig.autoTxtMimeType,
    buffer: Buffer.from(text, 'utf8'),
  };
}

function optionalAttachment(file, uploadsConfig, kind) {
  return file ? validateAttachment(file, uploadsConfig, kind) : null;
}

function describeAutoTxt(autoTxt) {
  return {
    text: `Archivo adjunto ${autoTxt.filename}:\n${autoTxt.buffer.toString('utf8')}`,
  };
}

function buildParts(prompt, autoTxt, packedFromPrompt, imageFile) {
  const parts = [];
  if (packedFromPrompt) parts.push(describeAutoTxt(autoTxt));
  else parts.push({ text: prompt });
  if (autoTxt && !packedFromPrompt) parts.push(describeAutoTxt(autoTxt));
  if (imageFile) {
    parts.push({
      inlineData: {
        mimeType: imageFile.mimetype,
        data: imageFile.buffer.toString('base64'),
      },
    });
  }
  return parts;
}

function normalizePayload(req, configModule) {
  const uploadsConfig = configModule.getUploadsConfig();
  const threshold = configModule.getConfig().autoTxtLineThreshold;
  const body = req.body || {};
  const files = req.files || {};
  const prompt = validatePrompt(body.prompt, uploadsConfig);
  const autoTxtFile = optionalAttachment(files.autoTxtFile && files.autoTxtFile[0], uploadsConfig, 'text');
  const imageFile = optionalAttachment(files.imageFile && files.imageFile[0], uploadsConfig, 'image');
  const manual = parseManualFlag(body.autoTxtManual);
  const lineCount = countLines(prompt);
  const useAutoTxt = Boolean(autoTxtFile) || manual || lineCount > threshold;
  const packedFromPrompt = !autoTxtFile && useAutoTxt;
  const autoTxt = autoTxtFile || (packedFromPrompt ? packAutoTxt(prompt, uploadsConfig) : null);
  if (autoTxt && autoTxt.buffer.length > uploadsConfig.maxTextBytes) {
    throw new PayloadError('El contenido empaquetado supera el tamaño máximo permitido.');
  }
  return {
    usedAutoTxt: useAutoTxt,
    parts: buildParts(prompt, autoTxt, packedFromPrompt, imageFile),
    meta: { lineCount, threshold, autoTxtFilename: autoTxt ? autoTxt.filename : null },
  };
}

module.exports = { normalizePayload, countLines, parseManualFlag, packAutoTxt, PayloadError };

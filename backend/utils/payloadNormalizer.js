const {
  PAYLOAD_MODES, PayloadError, validatePrompt, validateMode,
  validatePreviousCode, validateDebugDocReference, validateCombinedTextBytes, validateAttachment,
} = require('./attachmentValidator');
const { extractFirstUrl } = require('./urlSecurity');

const URL_EXTRACTION_STATUS = {
  NONE: 'none',
  EXTRACTED: 'extracted',
  FALLBACK_SEARCH: 'fallback_search',
  FAILED: 'failed',
};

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
  return { text: `Archivo adjunto ${autoTxt.filename}:\n${autoTxt.buffer.toString('utf8')}` };
}

function formatDebugCodePart(previousCode) {
  return { text: `[CODIGO_SAIL_PREVIO]\n${previousCode}\n[/CODIGO_SAIL_PREVIO]` };
}

function buildParts(prompt, autoTxt, packedFromPrompt, imageFile, previousCode) {
  const parts = [];
  parts.push(packedFromPrompt ? describeAutoTxt(autoTxt) : { text: prompt });
  if (autoTxt && !packedFromPrompt) parts.push(describeAutoTxt(autoTxt));
  if (previousCode) parts.push(formatDebugCodePart(previousCode));
  if (imageFile) {
    parts.push({
      inlineData: { mimeType: imageFile.mimetype, data: imageFile.buffer.toString('base64') },
    });
  }
  return parts;
}

function resolveAutoTxt(prompt, autoTxtFile, manual, uploadsConfig, threshold) {
  const lineCount = countLines(prompt);
  const useAutoTxt = Boolean(autoTxtFile) || manual || lineCount > threshold;
  const packedFromPrompt = !autoTxtFile && useAutoTxt;
  const autoTxt = autoTxtFile || (packedFromPrompt ? packAutoTxt(prompt, uploadsConfig) : null);
  if (autoTxt && autoTxt.buffer.length > uploadsConfig.maxTextBytes) {
    throw new PayloadError('El contenido empaquetado supera el tamaño máximo permitido.');
  }
  return { lineCount, useAutoTxt, packedFromPrompt, autoTxt };
}

function normalizePayload(req, configModule) {
  const uploadsConfig = configModule.getUploadsConfig();
  const threshold = configModule.getConfig().autoTxtLineThreshold;
  const body = req.body || {};
  const files = req.files || {};
  const prompt = validatePrompt(body.prompt, uploadsConfig);
  const mode = validateMode(body.mode);
  const previousCode = validatePreviousCode(body.previousCode, mode, uploadsConfig);
  const debugDocReference = validateDebugDocReference(body.debugDocReference, mode);
  validateCombinedTextBytes(prompt, previousCode, debugDocReference, uploadsConfig);
  const autoTxtFile = optionalAttachment(files.autoTxtFile && files.autoTxtFile[0], uploadsConfig, 'text');
  const imageFile = optionalAttachment(files.imageFile && files.imageFile[0], uploadsConfig, 'image');
  const manual = parseManualFlag(body.autoTxtManual);
  const packed = resolveAutoTxt(prompt, autoTxtFile, manual, uploadsConfig, threshold);
  return {
    mode,
    previousCode,
    debugDocReference,
    usedAutoTxt: packed.useAutoTxt,
    detectedUrl: extractFirstUrl(prompt),
    urlFallbackRequired: false,
    urlExtractionStatus: URL_EXTRACTION_STATUS.NONE,
    parts: buildParts(prompt, packed.autoTxt, packed.packedFromPrompt, imageFile, previousCode),
    meta: { lineCount: packed.lineCount, threshold, autoTxtFilename: packed.autoTxt ? packed.autoTxt.filename : null },
  };
}

function formatExtractedUrlPart(url, content) {
  return { text: `[CONTENIDO_URL_EXTRAIDO: ${url}]\n${content}\n[/CONTENIDO_URL_EXTRAIDO]` };
}

function attachUrlExtraction(payload, extraction) {
  if (!payload.detectedUrl) {
    return { ...payload, urlFallbackRequired: false, urlExtractionStatus: URL_EXTRACTION_STATUS.NONE };
  }
  if (extraction && extraction.ok && extraction.content) {
    const sourceUrl = extraction.url || payload.detectedUrl;
    return {
      ...payload,
      extractedUrl: sourceUrl,
      parts: [...payload.parts, formatExtractedUrlPart(sourceUrl, extraction.content)],
      urlFallbackRequired: false,
      urlExtractionStatus: URL_EXTRACTION_STATUS.EXTRACTED,
    };
  }
  if (extraction && extraction.blocked) {
    return { ...payload, urlFallbackRequired: false, urlExtractionStatus: URL_EXTRACTION_STATUS.FAILED };
  }
  return { ...payload, urlFallbackRequired: true, urlExtractionStatus: URL_EXTRACTION_STATUS.FALLBACK_SEARCH };
}

function attachDebugReference(payload, refResult) {
  if (payload.mode !== PAYLOAD_MODES.DEBUG || !refResult || !refResult.trace || !refResult.trace.provided) {
    return payload;
  }
  const useRefStatus = !payload.detectedUrl;
  const urlExtractionStatus = useRefStatus
    ? (refResult.urlExtractionStatus || URL_EXTRACTION_STATUS.NONE)
    : payload.urlExtractionStatus;
  const urlFallbackRequired = useRefStatus
    ? Boolean(refResult.urlFallbackRequired)
    : Boolean(payload.urlFallbackRequired || refResult.urlFallbackRequired);
  const extractedUrl = payload.extractedUrl || (refResult.extractedUrls && refResult.extractedUrls[0]) || undefined;
  return {
    ...payload,
    urlExtractionStatus,
    urlFallbackRequired,
    ...(extractedUrl ? { extractedUrl } : {}),
    debugReferenceSummary: refResult.summary || '',
    debugReference: refResult.trace,
  };
}

module.exports = {
  normalizePayload, attachUrlExtraction, attachDebugReference, formatExtractedUrlPart,
  formatDebugCodePart, URL_EXTRACTION_STATUS, PAYLOAD_MODES, countLines, parseManualFlag, packAutoTxt, PayloadError,
};

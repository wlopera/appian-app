import { IMAGE_COMPRESSION } from '../config/uiConfig.js';

const processedFiles = new WeakSet();
const MIME_EXTENSIONS = Object.freeze({
  'image/webp': '.webp',
  'image/jpeg': '.jpg',
  'image/png': '.png',
});

export function shouldCompressImage(file, config = IMAGE_COMPRESSION) {
  if (!config?.enabled || !file || typeof file.size !== 'number') return false;
  if (processedFiles.has(file)) return false;
  if (file.size < config.minBytesToCompress) return false;
  return Boolean(config.compressibleMimeTypes?.includes(file.type));
}

export function computeScaledDimensions(width, height, maxDimensionPx) {
  if (!width || !height || width <= 0 || height <= 0) {
    return { width: 0, height: 0 };
  }
  const largestSide = Math.max(width, height);
  if (!maxDimensionPx || largestSide <= maxDimensionPx) {
    return { width, height };
  }
  const scale = maxDimensionPx / largestSide;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function buildCompressedFileName(originalName, mimeType) {
  const ext = MIME_EXTENSIONS[mimeType] || '.jpg';
  const base = (originalName || 'image').replace(/\.[^.]+$/, '') || 'image';
  return `${base}${ext}`;
}

async function loadImageSource(file) {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close?.() };
  }
  const objectUrl = URL.createObjectURL(file);
  const img = await new Promise((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    element.src = objectUrl;
  });
  return { source: img, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height, release: () => URL.revokeObjectURL(objectUrl) };
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), mimeType, quality));
}

async function encodeWithFallback(canvas, config, quality) {
  const primary = await canvasToBlob(canvas, config.outputMimeType, quality);
  if (primary && primary.type === config.outputMimeType) return primary;
  return canvasToBlob(canvas, config.fallbackMimeType, quality);
}

async function encodeToTargetSize(canvas, config) {
  let lastBlob = null;
  let quality = config.initialQuality;
  while (quality >= config.minQuality) {
    const blob = await encodeWithFallback(canvas, config, quality);
    if (blob) lastBlob = blob;
    if (blob && blob.size <= config.targetMaxBytes) return blob;
    quality = Number((quality - config.qualityStep).toFixed(2));
  }
  return lastBlob;
}

async function compressWithBrowserCanvas(file, config) {
  if (typeof document === 'undefined') return null;
  const loaded = await loadImageSource(file);
  try {
    const { width, height } = computeScaledDimensions(loaded.width, loaded.height, config.maxDimensionPx);
    if (!width || !height) return null;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(loaded.source, 0, 0, width, height);
    return await encodeToTargetSize(canvas, config);
  } finally {
    loaded.release();
  }
}

export async function compressImageFile(file, { config = IMAGE_COMPRESSION, adapter = compressWithBrowserCanvas } = {}) {
  const originalBytes = file?.size || 0;
  if (!shouldCompressImage(file, config)) {
    return { file, compressed: false, originalBytes, finalBytes: originalBytes };
  }
  try {
    const blob = await adapter(file, config);
    if (!blob || blob.size >= originalBytes) {
      processedFiles.add(file);
      return { file, compressed: false, originalBytes, finalBytes: originalBytes };
    }
    const outputType = blob.type || config.fallbackMimeType;
    const name = buildCompressedFileName(file.name, outputType);
    const nextFile = new File([blob], name, { type: outputType, lastModified: file.lastModified || Date.now() });
    processedFiles.add(nextFile);
    return { file: nextFile, compressed: true, originalBytes, finalBytes: nextFile.size };
  } catch {
    return { file, compressed: false, originalBytes, finalBytes: originalBytes };
  }
}

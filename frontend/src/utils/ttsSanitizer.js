import { MEDIA } from '../config/uiConfig.js';

export function sanitizeForTts(text) {
  if (typeof text !== 'string' || !text.trim()) return '';
  return MEDIA.ttsSanitizePatterns
    .reduce((clean, pattern) => clean.replace(pattern, ' '), text)
    .trim();
}

export function countLines(text) {
  if (!text) return 0;
  return text.split(/\r\n|\r|\n/).length;
}

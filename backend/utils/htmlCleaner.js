const NAMED_ENTITIES = Object.freeze({
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
});

const ENTITY_PATTERN = /&(#x[\da-f]+|#\d+|[a-z]+);/gi;
const PRE_PATTERN = /<pre\b[^>]*>([\s\S]*?)<\/pre>/gi;
const INLINE_CODE_PATTERN = /<code\b[^>]*>([\s\S]*?)<\/code>/gi;
const NOISE_BLOCK_PATTERN = /<(script|style|noscript|svg|nav|header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi;
const LINE_BREAK_TAG_PATTERN = /<br\s*\/?>|<\/(p|div|section|article|li|tr|h[1-6])>/gi;
const ANY_TAG_PATTERN = /<[^>]+>/g;
const HTML_COMMENT_PATTERN = /<!--[\s\S]*?-->/g;

function decodeCodePoint(digits, radix) {
  const code = parseInt(digits, radix);
  if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) return '';
  return String.fromCodePoint(code);
}

function decodeHtmlEntities(text) {
  if (typeof text !== 'string') return '';
  return text.replace(ENTITY_PATTERN, (full, entity) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith('#x')) return decodeCodePoint(lower.slice(2), 16);
    if (lower.startsWith('#')) return decodeCodePoint(lower.slice(1), 10);
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, lower)
      ? NAMED_ENTITIES[lower]
      : full;
  });
}

function preservePreBlocks(html, blocks) {
  return html.replace(PRE_PATTERN, (_, inner) => {
    const cleaned = decodeHtmlEntities(inner.replace(ANY_TAG_PATTERN, '')).trim();
    const token = `@@PRE_BLOCK_${blocks.size}@@`;
    blocks.set(token, cleaned ? `\n\`\`\`\n${cleaned}\n\`\`\`\n` : '');
    return `\n${token}\n`;
  });
}

function preserveInlineCode(html, blocks) {
  return html.replace(INLINE_CODE_PATTERN, (_, inner) => {
    const cleaned = decodeHtmlEntities(inner.replace(ANY_TAG_PATTERN, ''))
      .replace(/\s+/g, ' ')
      .trim();
    const token = `@@INLINE_CODE_${blocks.size}@@`;
    blocks.set(token, cleaned ? `\`${cleaned}\`` : '');
    return token;
  });
}

function preserveCodeBlocks(html) {
  const blocks = new Map();
  const withoutPre = preservePreBlocks(html, blocks);
  const masked = preserveInlineCode(withoutPre, blocks);
  return { html: masked, blocks };
}

function stripNoiseAndTags(html) {
  const withoutComments = html.replace(HTML_COMMENT_PATTERN, '');
  const withoutNoise = withoutComments.replace(NOISE_BLOCK_PATTERN, ' ');
  const withBreaks = withoutNoise.replace(LINE_BREAK_TAG_PATTERN, '\n');
  const plain = withBreaks.replace(ANY_TAG_PATTERN, '');
  return decodeHtmlEntities(plain);
}

function truncateText(text, maxChars) {
  if (Number.isInteger(maxChars) && maxChars > 0 && text.length > maxChars) {
    return text.slice(0, maxChars);
  }
  return text;
}

function restoreAndNormalize(text, blocks, maxChars) {
  let restored = text;
  for (const [token, value] of blocks.entries()) {
    restored = restored.replace(token, () => value);
  }
  const normalized = restored
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return truncateText(normalized, maxChars);
}

function cleanHtml(html, maxChars) {
  if (typeof html !== 'string') return '';
  const { html: masked, blocks } = preserveCodeBlocks(html);
  const stripped = stripNoiseAndTags(masked);
  return restoreAndNormalize(stripped, blocks, maxChars);
}

function cleanPlainText(rawText, maxChars) {
  if (typeof rawText !== 'string') return '';
  const normalized = rawText.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return truncateText(normalized, maxChars);
}

module.exports = { decodeHtmlEntities, cleanHtml, cleanPlainText };

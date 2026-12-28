const { cleanHtml, decodeHtmlEntities } = require('./htmlCleaner');

const STRIP_BLOCKS_PATTERN = /<!--[\s\S]*?-->|<(script|style|noscript|svg|nav|header|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi;
const NOISE_CONTAINER_OPEN = /<(div|section)\b[^>]*\b(?:id|class|role)\s*=\s*["'][^"']*(?:\b(?:sidebar|sidenav|side-nav|toc|table-of-contents|breadcrumb|related-recipes|complementary)\b|cookie|consent|onetrust)[^"']*["'][^>]*>/gi;
const MAIN_PATTERN = /<main\b[^>]*>([\s\S]*?)<\/main>/i;
const H1_PATTERN = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i;
const H2_PATTERN = /<h2\b[^>]*>([\s\S]*?)<\/h2>/gi;
const EXAMPLE_NODE_PATTERN = /<(h[34]|pre)\b[^>]*>([\s\S]*?)<\/\1>/gi;
const CELL_SEP_PATTERN = /<\/t[hd]>\s*<t[hd]\b[^>]*>/gi;
const ANY_TAG_PATTERN = /<[^>]+>/g;
const DISCARD_SECTION_RE = /^(related recipes|related patterns|see also|feedback|was this page helpful|related topics)/i;
const PRIORITY_REGEXES = [
  /^(function|syntax|signature)\b/i,
  /^(parameters|inputs|arguments|properties)\b/i,
  /^(feature compatibility|compatibility|old versions|older versions|version history)\b/i,
  /^(examples?|sail examples?|code examples?)\b/i,
];

function parseOrigin(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.origin : null;
  } catch {
    return null;
  }
}

function isAppianDocsUrl(urlString, officialDocsConfig) {
  if (typeof urlString !== 'string' || !officialDocsConfig) return false;
  const { allowedDomains, docPathSegment } = officialDocsConfig;
  if (!Array.isArray(allowedDomains) || typeof docPathSegment !== 'string') return false;
  const segment = docPathSegment.trim().toLowerCase();
  const targetOrigin = parseOrigin(urlString);
  if (!segment || !targetOrigin) return false;
  const allowed = new Set(allowedDomains.map(parseOrigin).filter(Boolean));
  return allowed.has(targetOrigin) && new URL(urlString).pathname.toLowerCase().includes(segment);
}

function findTagCloseEnd(html, tagName, fromIndex) {
  const tokenRe = new RegExp(`<(/?)${tagName}\\b[^>]*>`, 'gi');
  tokenRe.lastIndex = fromIndex;
  let depth = 1;
  let match;
  while ((match = tokenRe.exec(html)) !== null) {
    depth += match[1] ? -1 : (match[0].endsWith('/>') ? 0 : 1);
    if (depth === 0) return tokenRe.lastIndex;
  }
  return fromIndex;
}

function stripNoiseContainers(html) {
  let result = '';
  let cursor = 0;
  NOISE_CONTAINER_OPEN.lastIndex = 0;
  let match;
  while ((match = NOISE_CONTAINER_OPEN.exec(html)) !== null) {
    if (match.index < cursor) continue;
    result += html.slice(cursor, match.index);
    const openEnd = match.index + match[0].length;
    cursor = match[0].endsWith('/>') ? openEnd : findTagCloseEnd(html, match[1], openEnd);
    NOISE_CONTAINER_OPEN.lastIndex = cursor;
  }
  return result + html.slice(cursor);
}

function cleanHeadingText(raw) {
  return decodeHtmlEntities(String(raw || '').replace(ANY_TAG_PATTERN, '')).replace(/\s+/g, ' ').trim();
}

function splitSections(html) {
  const matches = [...html.matchAll(H2_PATTERN)];
  if (!matches.length) return { introHtml: html, sections: [] };
  const sections = matches.map((match, idx) => ({
    heading: cleanHeadingText(match[1]),
    html: html.slice(match.index + match[0].length, idx + 1 < matches.length ? matches[idx + 1].index : html.length),
  }));
  return { introHtml: html.slice(0, matches[0].index), sections };
}

function extractExamples(sectionHtml) {
  const nodes = [...sectionHtml.matchAll(EXAMPLE_NODE_PATTERN)];
  if (!nodes.some((n) => n[1].toLowerCase() === 'pre')) return cleanHtml(sectionHtml);
  return nodes
    .map((n) => (n[1].toLowerCase() === 'pre' ? cleanHtml(n[0]) : `### ${cleanHeadingText(n[2])}`))
    .filter(Boolean)
    .join('\n\n');
}

function classifyPriority(heading) {
  if (DISCARD_SECTION_RE.test(heading)) return -1;
  const idx = PRIORITY_REGEXES.findIndex((re) => re.test(heading));
  return idx >= 0 ? idx : PRIORITY_REGEXES.length;
}

function formatSection(section, priority) {
  const body = priority === 3 ? extractExamples(section.html) : cleanHtml(section.html.replace(CELL_SEP_PATTERN, ' | '));
  return body ? `## ${section.heading}\n${body}` : '';
}

function cleanAppianDocHtml(html, maxChars) {
  if (typeof html !== 'string') return '';
  const stripped = stripNoiseContainers(html.replace(STRIP_BLOCKS_PATTERN, ' '));
  const scoped = (stripped.match(MAIN_PATTERN) || [null, stripped])[1];
  const h1Match = scoped.match(H1_PATTERN) || stripped.match(H1_PATTERN);
  const { introHtml, sections } = splitSections(scoped);
  const introBody = cleanHtml(introHtml.replace(H1_PATTERN, '').replace(CELL_SEP_PATTERN, ' | '));
  const buckets = Array.from({ length: PRIORITY_REGEXES.length + 1 }, () => []);
  for (const section of sections) {
    const priority = classifyPriority(section.heading);
    const formatted = priority >= 0 ? formatSection(section, priority) : '';
    if (formatted) buckets[priority].push(formatted);
  }
  const combined = [h1Match ? `# ${cleanHeadingText(h1Match[1])}` : '', introBody, ...buckets.flat()].filter(Boolean).join('\n\n') || cleanHtml(scoped);
  return Number.isInteger(maxChars) && maxChars > 0 && combined.length > maxChars ? combined.slice(0, maxChars) : combined;
}

module.exports = { isAppianDocsUrl, cleanAppianDocHtml };

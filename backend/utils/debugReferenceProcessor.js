const fs = require('node:fs');
const path = require('node:path');
const { extractUrlContent } = require('../services/urlExtractor');
const { cleanHtml, cleanPlainText } = require('./htmlCleaner');
const { cleanAppianDocHtml } = require('./appianDocCleaner');

const MAX_DEBUG_REF_URLS = 2;
const DEFAULT_CONFIG_PATH = path.join(__dirname, '..', 'config', 'appConfig.json');
const URL_GLOBAL_PATTERN = /https?:\/\/[^\s<>]+/gi;
const TRAILING_URL_CHARS = new Set(['.', ',', ';', '!', '?', ')', ']', '>', "'", '"']);
const HTML_TAG_PATTERN = /<\/?(?:html|head|body|div|span|p|br|table|thead|tbody|tr|td|th|ul|ol|li|h[1-6]|pre|code|section|article|main|nav|header|footer|aside|script|style|a)\b[^>]*>/i;
const APPIAN_DOC_HINT_PATTERN = /<(?:main|h2|table)\b/i;
const DELIMITER_PATTERN = /\[\/?REFERENCIA_OFICIAL_PARAMETROS_VALIDOS\]/gi;
const NEUTRALIZED_DELIMITER = '[REFERENCIA_NEUTRALIZADA]';

function loadDefaultConfig() {
  const cfg = JSON.parse(fs.readFileSync(DEFAULT_CONFIG_PATH, 'utf8'));
  return { maxChars: cfg.urlMaxChars, minContentChars: cfg.urlMinContentChars, officialDocs: cfg.officialDocs };
}

function resolveOptions(options = {}) {
  const defaults = loadDefaultConfig();
  const extra = options.config || {};
  const maxChars = extra.maxChars ?? extra.urlMaxChars ?? defaults.maxChars;
  const minContentChars = extra.minContentChars ?? extra.urlMinContentChars ?? defaults.minContentChars;
  const officialDocs = options.officialDocs || extra.officialDocs || defaults.officialDocs;
  const urlConfig = { ...extra, maxChars, minContentChars, officialDocs };
  return { maxChars, minContentChars, officialDocs, urlConfig, extractUrl: options.extractUrl || extractUrlContent, fetchImpl: options.fetchImpl, lookup: options.lookup };
}

function trimTrailingUrlChars(raw) {
  let end = raw.length;
  while (end > 0 && TRAILING_URL_CHARS.has(raw[end - 1])) end -= 1;
  return raw.slice(0, end);
}

function extractUrls(text) {
  if (typeof text !== 'string' || !text) return [];
  const seen = new Set();
  for (const match of text.matchAll(URL_GLOBAL_PATTERN)) {
    try { seen.add(new URL(trimTrailingUrlChars(match[0])).href); } catch { continue; }
  }
  return [...seen];
}

function stripUrlQuery(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || ''));
    return `${parsed.origin}${parsed.pathname}`;
  } catch { return ''; }
}

function sanitizeDelimiters(text) {
  return typeof text === 'string' ? text.replace(DELIMITER_PATTERN, NEUTRALIZED_DELIMITER) : '';
}

function cleanDesignerText(rawText) {
  const residual = rawText.replace(URL_GLOBAL_PATTERN, ' ');
  if (!residual.trim()) return '';
  if (HTML_TAG_PATTERN.test(residual)) {
    return APPIAN_DOC_HINT_PATTERN.test(residual) ? cleanAppianDocHtml(residual) : cleanHtml(residual);
  }
  return cleanPlainText(residual).replace(/[ \t]+$/gm, '').trim();
}

async function fetchReferenceUrls(urls, resolved) {
  const extractedBlocks = [];
  const failedResults = [];
  const baseOpts = { config: resolved.urlConfig, officialDocs: resolved.officialDocs };
  if (resolved.fetchImpl) baseOpts.fetchImpl = resolved.fetchImpl;
  if (resolved.lookup) baseOpts.lookup = resolved.lookup;
  for (const url of urls) {
    let result;
    try { result = await resolved.extractUrl(url, baseOpts); } catch (error) {
      result = { ok: false, blocked: false, reason: error.message || 'extractor_error' };
    }
    if (result && result.ok && result.content) extractedBlocks.push({ url: result.url || url, content: result.content });
    else failedResults.push({ url, blocked: Boolean(result && result.blocked), reason: (result && result.reason) || 'unknown' });
  }
  return { extractedBlocks, failedResults };
}

function composeSummary(designerText, extractedBlocks, maxChars) {
  const designerPart = sanitizeDelimiters(designerText).slice(0, maxChars);
  if (!extractedBlocks.length) return designerPart;
  const sep = designerPart ? '\n\n' : '';
  const remaining = maxChars - designerPart.length - sep.length;
  if (remaining <= 0) return designerPart;
  const urlCombined = extractedBlocks
    .map((block) => `[Fuente URL: ${stripUrlQuery(block.url)}]\n${sanitizeDelimiters(block.content)}`)
    .join('\n\n');
  return `${designerPart}${sep}${urlCombined.slice(0, remaining)}`;
}

function resolveExtractionOutcome(attemptedCount, extractedBlocks, failedResults, summaryLength, minContentChars) {
  if (attemptedCount === 0) return { urlFallbackRequired: false, urlExtractionStatus: 'none' };
  if (extractedBlocks.length > 0) return { urlFallbackRequired: false, urlExtractionStatus: 'extracted' };
  if (failedResults.every((item) => item.blocked)) return { urlFallbackRequired: false, urlExtractionStatus: 'failed' };
  if (summaryLength >= minContentChars) return { urlFallbackRequired: false, urlExtractionStatus: 'failed' };
  return { urlFallbackRequired: true, urlExtractionStatus: 'fallback_search' };
}

function buildEmptyResult() {
  return {
    summary: '', urlFallbackRequired: false, urlExtractionStatus: 'none', extractedUrls: [], failedUrls: [],
    trace: { provided: false, hasUrls: false, hasDesignerText: false, extractedChars: 0 },
  };
}

async function processDebugReference(rawReference, options = {}) {
  if (typeof rawReference !== 'string' || !rawReference.trim()) return buildEmptyResult();
  const resolved = resolveOptions(options);
  const detectedUrls = extractUrls(rawReference);
  const promptUrls = new Set(extractUrls(options.prompt || ''));
  const urlsToFetch = detectedUrls.filter((url) => !promptUrls.has(url)).slice(0, MAX_DEBUG_REF_URLS);
  const designerText = cleanDesignerText(rawReference);
  const { extractedBlocks, failedResults } = urlsToFetch.length
    ? await fetchReferenceUrls(urlsToFetch, resolved)
    : { extractedBlocks: [], failedResults: [] };
  const summary = composeSummary(designerText, extractedBlocks, resolved.maxChars);
  const outcome = resolveExtractionOutcome(urlsToFetch.length, extractedBlocks, failedResults, summary.length, resolved.minContentChars);
  return {
    summary, ...outcome,
    extractedUrls: extractedBlocks.map((block) => stripUrlQuery(block.url)),
    failedUrls: failedResults.map((item) => ({ url: stripUrlQuery(item.url), blocked: item.blocked, reason: item.reason })),
    trace: { provided: true, hasUrls: detectedUrls.length > 0, hasDesignerText: designerText.length > 0, extractedChars: summary.length },
  };
}

module.exports = { MAX_DEBUG_REF_URLS, extractUrls, sanitizeDelimiters, processDebugReference };

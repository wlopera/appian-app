const fs = require('node:fs');
const path = require('node:path');
const { validatePublicUrl } = require('../utils/urlSecurity');
const { cleanHtml, cleanPlainText } = require('../utils/htmlCleaner');
const { isAppianDocsUrl, cleanAppianDocHtml } = require('../utils/appianDocCleaner');

const DEFAULT_CONFIG_PATH = path.join(__dirname, '..', 'config', 'appConfig.json');
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

function loadDefaultUrlConfig() {
  const settings = JSON.parse(fs.readFileSync(DEFAULT_CONFIG_PATH, 'utf8'));
  return {
    timeoutMs: settings.urlFetchTimeoutMs,
    maxBytes: settings.urlMaxBytes,
    maxChars: settings.urlMaxChars,
    maxRedirects: settings.urlMaxRedirects,
    minContentChars: settings.urlMinContentChars,
    allowedContentTypes: settings.urlAllowedContentTypes,
    officialDocs: settings.officialDocs,
  };
}

function mergeUrlConfig(options = {}) {
  const base = loadDefaultUrlConfig();
  const extra = options.config || {};
  return { ...base, ...extra, officialDocs: options.officialDocs || extra.officialDocs || base.officialDocs };
}

function parseMimeType(header) {
  return String(header || '').split(';')[0].trim().toLowerCase();
}

async function cancelBodySafely(response) {
  try {
    if (response && response.body && typeof response.body.cancel === 'function') {
      await response.body.cancel();
    }
  } catch {
  }
}

function concatChunks(chunks, total) {
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8').decode(merged);
}

async function readStreamLimited(response, maxBytes) {
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return { ok: false, reason: 'payload_too_large' };
    }
    chunks.push(value);
  }
  return { ok: true, text: concatChunks(chunks, total) };
}

async function readLimitedText(response, maxBytes) {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await cancelBodySafely(response);
    return { ok: false, reason: 'payload_too_large' };
  }
  if (response.body && typeof response.body.getReader === 'function') {
    return readStreamLimited(response, maxBytes);
  }
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > maxBytes) return { ok: false, reason: 'payload_too_large' };
  return { ok: true, text: new TextDecoder('utf-8').decode(buffer) };
}

async function fetchWithSafeRedirects(initialUrl, config, deps, signal) {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= config.maxRedirects; hop += 1) {
    const check = await validatePublicUrl(currentUrl, { lookup: deps.lookup });
    if (!check.ok) return { ok: false, blocked: check.blocked, reason: check.reason };
    const response = await deps.fetchImpl(check.url, {
      method: 'GET',
      redirect: 'manual',
      signal,
      headers: { Accept: 'text/html, text/plain;q=0.9' },
    });
    if (!REDIRECT_STATUSES.has(response.status)) {
      return { ok: true, response, url: check.url };
    }
    const location = response.headers.get('location');
    await cancelBodySafely(response);
    if (!location) return { ok: false, blocked: false, reason: 'invalid_redirect' };
    if (hop === config.maxRedirects) {
      return { ok: false, blocked: false, reason: 'too_many_redirects' };
    }
    currentUrl = new URL(location, check.url).href;
  }
  return { ok: false, blocked: false, reason: 'too_many_redirects' };
}

async function processResponse(response, finalUrl, config) {
  if (!response.ok) {
    await cancelBodySafely(response);
    return { ok: false, blocked: false, reason: `http_${response.status}` };
  }
  const mimeType = parseMimeType(response.headers.get('content-type'));
  if (!config.allowedContentTypes.includes(mimeType)) {
    await cancelBodySafely(response);
    return { ok: false, blocked: false, reason: 'unsupported_content_type' };
  }
  const read = await readLimitedText(response, config.maxBytes);
  if (!read.ok) return { ok: false, blocked: false, reason: read.reason };
  const isOfficialDoc = mimeType !== 'text/plain' && isAppianDocsUrl(finalUrl, config.officialDocs);
  const content = mimeType === 'text/plain'
    ? cleanPlainText(read.text, config.maxChars)
    : (isOfficialDoc ? cleanAppianDocHtml(read.text, config.maxChars) : cleanHtml(read.text, config.maxChars));
  if (content.length < config.minContentChars) {
    return { ok: false, blocked: false, reason: 'empty_content' };
  }
  return { ok: true, blocked: false, url: finalUrl, content, contentType: mimeType, isOfficialDoc };
}

async function extractUrlContent(rawUrl, options = {}) {
  const config = mergeUrlConfig(options);
  const deps = { fetchImpl: options.fetchImpl || globalThis.fetch, lookup: options.lookup };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const fetched = await fetchWithSafeRedirects(rawUrl, config, deps, controller.signal);
    if (!fetched.ok) return fetched;
    return await processResponse(fetched.response, fetched.url, config);
  } catch (error) {
    const timedOut = (error && error.name === 'AbortError') || controller.signal.aborted;
    return { ok: false, blocked: false, reason: timedOut ? 'timeout' : 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { extractUrlContent };

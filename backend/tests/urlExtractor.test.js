const { test } = require('node:test');
const assert = require('node:assert/strict');
const { extractFirstUrl } = require('../utils/urlSecurity');
const { decodeHtmlEntities } = require('../utils/htmlCleaner');
const { extractUrlContent } = require('../services/urlExtractor');

const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }];

function makeResponse(body, init = {}) {
  return new Response(body, {
    status: init.status || 200,
    headers: { 'content-type': 'text/html; charset=utf-8', ...(init.headers || {}) },
  });
}

function makeChunkedResponse(chunks, contentType = 'text/plain') {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { 'content-type': contentType } });
}

const BLOCKED_URLS = [
  'file:///etc/passwd', 'ftp://example.com/file', 'http://localhost:3001/api/config',
  'http://127.0.0.1/admin', 'http://[::1]/admin', 'http://[::ffff:127.0.0.1]/admin',
  'http://10.0.0.1/internal', 'http://172.16.0.1/internal', 'http://192.168.1.1/router',
  'http://169.254.169.254/latest/meta-data',
];

test('extractFirstUrl extrae la primera URL limpia y devuelve null si falta', () => {
  const url = extractFirstUrl('Revisa https://docs.appian.com/sail/26.9/page.html, y luego otra https://example.com.');
  assert.equal(url, 'https://docs.appian.com/sail/26.9/page.html');
  assert.equal(extractFirstUrl('Consulta sin enlaces de red'), null);
});

test('decodeHtmlEntities decodifica una sola pasada sin doble decodificación', () => {
  assert.equal(decodeHtmlEntities('&lt;tag&gt; &amp;lt;x&amp;gt; &#39;ok&#39;'), "<tag> &lt;x&gt; 'ok'");
});

test('extrae HTML preservando pre/code y eliminando ruido', async () => {
  const html = '<html><head><style>.x{color:red}</style><script>alert(1)</script></head>'
    + '<body><nav>Menu</nav><header>Cabecera</header><main><h1>Guia SAIL</h1>'
    + '<p>Usa <code>a!localVariables()</code> con cuidado.</p>'
    + '<pre><code>a!textField(label: &quot;Nombre&quot;)</code></pre></main><footer>Pie</footer></body></html>';
  const result = await extractUrlContent('https://docs.appian.com/guide', {
    lookup: publicLookup,
    fetchImpl: async () => makeResponse(html),
    config: { minContentChars: 10 },
  });
  assert.equal(result.ok, true);
  assert.ok(result.content.includes('`a!localVariables()`'));
  assert.ok(result.content.includes('```\na!textField(label: "Nombre")\n```'));
  assert.ok(!result.content.includes('alert(1)') && !result.content.includes('Menu'));
  assert.ok(!result.content.includes('Cabecera') && !result.content.includes('Pie'));
});

test('extrae text/plain y trunca estrictamente a maxChars', async () => {
  const text = 'linea de documentacion appian sail '.repeat(20);
  const result = await extractUrlContent('https://example.com/doc.txt', {
    lookup: publicLookup,
    fetchImpl: async () => makeResponse(text, { headers: { 'content-type': 'text/plain' } }),
    config: { maxChars: 80, minContentChars: 10 },
  });
  assert.equal(result.ok, true);
  assert.equal(result.content.length, 80);
});

test('devuelve timeout cuando fetch excede urlFetchTimeoutMs', async () => {
  const fetchImpl = (_, opts) => new Promise((_, reject) => {
    opts.signal.addEventListener('abort', () => {
      reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    });
  });
  const result = await extractUrlContent('https://example.com/slow', {
    lookup: publicLookup,
    fetchImpl,
    config: { timeoutMs: 25 },
  });
  assert.deepEqual(result, { ok: false, blocked: false, reason: 'timeout' });
});

test('marca fallback recuperable ante HTTP 403 y 401', async () => {
  for (const status of [401, 403]) {
    const result = await extractUrlContent('https://example.com/private', {
      lookup: publicLookup,
      fetchImpl: async () => makeResponse('denied', { status }),
    });
    assert.deepEqual(result, { ok: false, blocked: false, reason: `http_${status}` });
  }
});

test('detecta cuerpo vacio SPA y Content-Type no permitido', async () => {
  const spa = await extractUrlContent('https://example.com/spa', {
    lookup: publicLookup,
    fetchImpl: async () => makeResponse('<div id="root"></div><script>boot()</script>'),
  });
  assert.deepEqual(spa, { ok: false, blocked: false, reason: 'empty_content' });
  const pdf = await extractUrlContent('https://example.com/file.pdf', {
    lookup: publicLookup,
    fetchImpl: async () => makeResponse('%PDF', { headers: { 'content-type': 'application/pdf' } }),
  });
  assert.deepEqual(pdf, { ok: false, blocked: false, reason: 'unsupported_content_type' });
});

test('rechaza exceso de maxBytes por Content-Length y por stream', async () => {
  const byHeader = await extractUrlContent('https://example.com/big', {
    lookup: publicLookup,
    fetchImpl: async () => makeResponse('x', { headers: { 'content-length': '200' } }),
    config: { maxBytes: 100 },
  });
  assert.deepEqual(byHeader, { ok: false, blocked: false, reason: 'payload_too_large' });
  const byStream = await extractUrlContent('https://example.com/stream', {
    lookup: publicLookup,
    fetchImpl: async () => makeChunkedResponse(['a'.repeat(60), 'b'.repeat(60)]),
    config: { maxBytes: 100 },
  });
  assert.deepEqual(byStream, { ok: false, blocked: false, reason: 'payload_too_large' });
});

test('bloquea SSRF por protocolo, host privado, IPv6 mapeada y DNS interno', async () => {
  for (const url of BLOCKED_URLS) {
    const result = await extractUrlContent(url, { lookup: publicLookup, fetchImpl: async () => makeResponse('ok') });
    assert.equal(result.ok, false, url);
    assert.equal(result.blocked, true, url);
  }
  const dnsRebind = await extractUrlContent('https://evil.example/data', {
    lookup: async () => [{ address: '10.0.0.5', family: 4 }],
    fetchImpl: async () => makeResponse('secret'),
  });
  assert.equal(dnsRebind.blocked, true);
});

test('bloquea redireccion 302 hacia metadata interna', async () => {
  const fetchImpl = async () => makeResponse('', {
    status: 302,
    headers: { location: 'http://169.254.169.254/latest/meta-data' },
  });
  const result = await extractUrlContent('https://example.com/redirect', { lookup: publicLookup, fetchImpl });
  assert.equal(result.ok, false);
  assert.equal(result.blocked, true);
  assert.equal(result.reason, 'blocked_host');
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isAppianDocsUrl, cleanAppianDocHtml } = require('../utils/appianDocCleaner');
const { extractUrlContent } = require('../services/urlExtractor');

const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }];
const DEFAULT_DOCS_CONFIG = {
  enabled: true,
  restrictToAllowedDomains: true,
  allowedDomains: ['https://docs.appian.com', 'https://community.appian.com'],
  docPathSegment: '/suite/help/',
  fallbackToAnyVersion: true,
};

function makeResponse(body, init = {}) {
  return new Response(body, {
    status: init.status || 200,
    headers: { 'content-type': 'text/html; charset=utf-8', ...(init.headers || {}) },
  });
}

function buildOfficialDocHtml(usageText = 'Nota breve de uso.') {
  return '<html><body>'
    + '<nav>Navegacion global</nav>'
    + '<div class="cookie-banner"><div>Aceptar cookies ahora</div></div>'
    + '<div class="sidebar"><div>Menu lateral oculto</div></div>'
    + '<aside>Indice lateral</aside>'
    + '<main><h1>Read-Only Grid</h1>'
    + '<p><code>a!gridField(label, data, columns)</code></p>'
    + `<h2>Usage considerations</h2><p>${usageText}</p>`
    + '<h2>Related recipes</h2><ul><li>Receta irrelevante 1</li></ul>'
    + '<h2>Examples</h2><p>Texto introductorio descartable.</p>'
    + '<h3>Basico</h3><pre><code>a!gridField(label: &quot;Items&quot;)</code></pre>'
    + '<h2>Old versions</h2><p>Cambios en 24.2.</p>'
    + '<h2>Feature compatibility</h2><p>Compatible con Records.</p>'
    + '<h2>Parameters</h2><table><tr><th>Name</th><th>Keyword</th><th>Types</th></tr>'
    + '<tr><td>Label</td><td><code>label</code></td><td>Text</td></tr></table>'
    + '</main><footer>Pie corporativo</footer></body></html>';
}

test('isAppianDocsUrl detecta dinámicamente origen y segmento sin hardcoding', () => {
  const customCfg = { allowedDomains: ['https://docs.miempresa.io/'], docPathSegment: '/Docs/Ref/' };
  assert.equal(isAppianDocsUrl('https://docs.miempresa.io/docs/ref/26.1/grid', customCfg), true);
  assert.equal(isAppianDocsUrl('https://docs.appian.com/suite/help/26.9/Grid.html', customCfg), false);
  assert.equal(isAppianDocsUrl('https://docs.appian.com/suite/help/26.9/Grid.html', DEFAULT_DOCS_CONFIG), true);
  assert.equal(isAppianDocsUrl('https://docs.appian.com/guide', DEFAULT_DOCS_CONFIG), false);
  assert.equal(isAppianDocsUrl('https://docs.appian.com.evil.com/suite/help/x', DEFAULT_DOCS_CONFIG), false);
  assert.equal(isAppianDocsUrl('no-es-url', DEFAULT_DOCS_CONFIG), false);
  assert.equal(isAppianDocsUrl('https://docs.appian.com/suite/help/x', null), false);
});

test('cleanAppianDocHtml prioriza título, firma, parámetros, compatibilidad, versiones y ejemplos', () => {
  const cleaned = cleanAppianDocHtml(buildOfficialDocHtml('X'.repeat(900)), 280);
  assert.ok(cleaned.includes('# Read-Only Grid'));
  assert.ok(cleaned.includes('`a!gridField(label, data, columns)`'));
  assert.ok(cleaned.includes('## Parameters'));
  assert.ok(cleaned.includes('Name | Keyword | Types'));
  assert.ok(cleaned.includes('## Old versions'));
  assert.ok(cleaned.includes('## Feature compatibility'));
  assert.ok(cleaned.includes('a!gridField(label: "Items")'));
  assert.ok(!cleaned.includes('XXXXXXXX'));
  assert.ok(cleaned.length <= 280);
});

test('cleanAppianDocHtml descarta navegación, cookies, sidebar, footer y Related recipes', () => {
  const cleaned = cleanAppianDocHtml(buildOfficialDocHtml());
  assert.ok(!cleaned.includes('Navegacion global'));
  assert.ok(!cleaned.includes('Aceptar cookies ahora'));
  assert.ok(!cleaned.includes('Menu lateral oculto'));
  assert.ok(!cleaned.includes('Indice lateral'));
  assert.ok(!cleaned.includes('Pie corporativo'));
  assert.ok(!cleaned.includes('Related recipes'));
  assert.ok(!cleaned.includes('Receta irrelevante 1'));
});

test('cleanAppianDocHtml extrae solo títulos y pre en Examples y hace fallback sin h2', () => {
  const cleaned = cleanAppianDocHtml(buildOfficialDocHtml());
  assert.ok(cleaned.includes('### Basico'));
  assert.ok(cleaned.includes('```\na!gridField(label: "Items")\n```'));
  assert.ok(!cleaned.includes('Texto introductorio descartable.'));
  const plainHtml = '<main><h1>Simple Doc</h1><p>Descripcion util de funcion.</p></main>';
  const fallback = cleanAppianDocHtml(plainHtml);
  assert.ok(fallback.includes('# Simple Doc'));
  assert.ok(fallback.includes('Descripcion util de funcion.'));
});

test('extractUrlContent usa appianDocCleaner solo para docs oficiales y conserva anti-SSRF', async () => {
  const official = await extractUrlContent('https://docs.appian.com/suite/help/26.9/Grid.html', {
    lookup: publicLookup,
    officialDocs: DEFAULT_DOCS_CONFIG,
    fetchImpl: async () => makeResponse(buildOfficialDocHtml()),
    config: { minContentChars: 10 },
  });
  assert.equal(official.ok, true);
  assert.equal(official.isOfficialDoc, true);
  assert.ok(official.content.includes('# Read-Only Grid'));
  assert.ok(!official.content.includes('Aceptar cookies ahora'));

  const generic = await extractUrlContent('https://example.com/blog', {
    lookup: publicLookup,
    officialDocs: DEFAULT_DOCS_CONFIG,
    fetchImpl: async () => makeResponse('<main><h1>Blog</h1><p>Texto general suficiente.</p></main>'),
    config: { minContentChars: 10 },
  });
  assert.equal(generic.ok, true);
  assert.equal(generic.isOfficialDoc, false);

  const ssrf = await extractUrlContent('https://docs.appian.com/suite/help/26.9/Grid.html', {
    lookup: publicLookup,
    officialDocs: DEFAULT_DOCS_CONFIG,
    fetchImpl: async () => makeResponse('', { status: 302, headers: { location: 'http://127.0.0.1/secret' } }),
  });
  assert.equal(ssrf.ok, false);
  assert.equal(ssrf.blocked, true);
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_OFFICIAL_DOCS,
  hasAppianTriggers,
  shouldUseGoogleSearch,
  isOfficialSource,
  extractDocVersion,
  buildGroundingDirective,
  extractGroundingSources,
  buildGroundingTrace,
} = require('../utils/groundingHelper');

const BASE_CONFIG = { appianVersion: '26.12', officialDocs: DEFAULT_OFFICIAL_DOCS };
const ALLOWED_HOSTS = ['docs.appian.com', 'community.appian.com'];

test('hasAppianTriggers y shouldUseGoogleSearch evalúan disparadores y aislamiento URL', () => {
  assert.equal(hasAppianTriggers({ prompt: 'Hola mundo' }), false);
  assert.equal(hasAppianTriggers({ prompt: 'Configura a!gridField' }), true);
  assert.equal(hasAppianTriggers({ prompt: 'Usa recordType!Pedido' }), true);
  assert.equal(hasAppianTriggers({ prompt: 'Llama rule!formatName' }), true);
  assert.equal(hasAppianTriggers({ prompt: 'Lee cons!MAX_ROWS' }), true);
  assert.equal(hasAppianTriggers({ prompt: 'Error APNX-1-4198-000' }), true);
  assert.equal(hasAppianTriggers({ mode: 'debug', prompt: 'Ajusta' }), true);
  assert.equal(hasAppianTriggers({ parts: [{ text: '[CONTENIDO_URL_EXTRAIDO: https://x]\na!textField()' }] }), false);
  assert.equal(shouldUseGoogleSearch(BASE_CONFIG, { prompt: 'Hola' }), false);
  assert.equal(shouldUseGoogleSearch(BASE_CONFIG, { prompt: 'Usa a!gridField' }), true);
  assert.equal(shouldUseGoogleSearch(BASE_CONFIG, { prompt: 'Usa a!gridField', urlExtractionStatus: 'extracted' }), false);
  assert.equal(shouldUseGoogleSearch(BASE_CONFIG, { prompt: 'Usa a!gridField', urlExtractionStatus: 'failed' }), false);
  assert.equal(shouldUseGoogleSearch({ ...BASE_CONFIG, officialDocs: { ...DEFAULT_OFFICIAL_DOCS, enabled: false } }, { prompt: 'a!gridField' }), false);
  assert.equal(shouldUseGoogleSearch({ ...BASE_CONFIG, officialDocs: { ...DEFAULT_OFFICIAL_DOCS, enabled: false } }, { urlFallbackRequired: true }), true);
});

test('buildGroundingDirective arma site:<host> sin esquema según modo y versión', () => {
  const restricted = buildGroundingDirective(BASE_CONFIG).join('\n');
  assert.ok(restricted.includes('site:docs.appian.com OR site:community.appian.com'));
  assert.equal(restricted.includes('site:https://'), false);
  assert.ok(restricted.includes('/suite/help/26.12/'));
  assert.ok(restricted.includes('Old versions'));
  assert.ok(restricted.includes('spokenSummary'));

  const strictNoFallback = buildGroundingDirective({ ...BASE_CONFIG, officialDocs: { ...DEFAULT_OFFICIAL_DOCS, fallbackToAnyVersion: false } }).join('\n');
  assert.ok(strictNoFallback.includes('estrictamente'));
  assert.equal(strictNoFallback.includes('Old versions'), false);

  const openNoVersion = buildGroundingDirective({ appianVersion: null, officialDocs: { ...DEFAULT_OFFICIAL_DOCS, restrictToAllowedDomains: false } }).join('\n');
  assert.ok(openNoVersion.includes('docs.appian.com, community.appian.com'));
  assert.ok(openNoVersion.includes('fuentes técnicas abiertas'));
  assert.equal(openNoVersion.includes('site:'), false);
  assert.equal(openNoVersion.includes('null'), false);
});

test('isOfficialSource y extractDocVersion validan dominio exacto y versión dinámica', () => {
  assert.equal(isOfficialSource('https://docs.appian.com/suite/help/26.12/Paging_Grid.html', 'Paging Grid', ALLOWED_HOSTS), true);
  assert.equal(isOfficialSource('https://sub.docs.appian.com/page', 'Sub', ALLOWED_HOSTS), true);
  assert.equal(isOfficialSource('https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc', 'docs.appian.com', ALLOWED_HOSTS), true);
  assert.equal(isOfficialSource('https://evil-docs.appian.com/page', 'Evil', ALLOWED_HOSTS), false);
  assert.equal(isOfficialSource('https://docs.appian.com.evil.com/page', 'docs.appian.com.evil.com', ALLOWED_HOSTS), false);
  assert.equal(isOfficialSource('https://stackoverflow.com/questions/1', 'SO', ALLOWED_HOSTS), false);
  assert.equal(extractDocVersion('https://docs.appian.com/suite/help/26.9/Grid.html', 'Grid', DEFAULT_OFFICIAL_DOCS), '26.9');
  assert.equal(extractDocVersion('https://custom.example/docs/25.4/Grid.html', 'Grid', { docPathSegment: '/docs/' }), '25.4');
  assert.equal(extractDocVersion('https://vertexaisearch.cloud.google.com/r/1', 'Appian 26.3 Grid', DEFAULT_OFFICIAL_DOCS), '26.3');
  assert.equal(extractDocVersion('https://docs.appian.com/landing', 'Overview', DEFAULT_OFFICIAL_DOCS), null);
});

test('extractGroundingSources sanitiza queries, deduplica y no lanza HEAD', () => {
  const response = {
    candidates: [{
      groundingMetadata: {
        groundingChunks: [
          { web: { uri: 'https://docs.appian.com/suite/help/26.12/Grid.html?token=secret', title: 'Read-Only Grid' } },
          { web: { uri: 'https://docs.appian.com/suite/help/26.12/Grid.html?other=1', title: 'Duplicate Grid' } },
          { web: { uri: 'https://vertexaisearch.cloud.google.com/redirect/xyz?sig=99', title: 'community.appian.com' } },
          { web: { uri: 'https://blog.example.com/appian?ref=a', title: 'External Blog' } },
        ],
      },
    }],
  };
  const sources = extractGroundingSources(response, BASE_CONFIG);
  assert.equal(sources.length, 3);
  assert.equal(sources[0].url, 'https://docs.appian.com/suite/help/26.12/Grid.html');
  assert.equal(sources[0].isOfficial, true);
  assert.equal(sources[0].docVersion, '26.12');
  assert.equal(sources[1].url, 'https://vertexaisearch.cloud.google.com/redirect/xyz');
  assert.equal(sources[1].isOfficial, true);
  assert.equal(sources[1].docVersion, null);
  assert.equal(sources[2].isOfficial, false);
  assert.equal(sources[2].docVersion, null);
});

test('buildGroundingTrace resuelve los cuatro modos canónicos', () => {
  const modelOnly = buildGroundingTrace({ currentConfig: { ...BASE_CONFIG, appianVersion: null }, generateConfig: {}, payload: {} });
  assert.equal(modelOnly.mode, 'model_only');
  assert.equal(modelOnly.preferredVersion, 'auto');
  assert.deepEqual(modelOnly.sources, []);

  const officialUrl = buildGroundingTrace({
    currentConfig: BASE_CONFIG,
    generateConfig: {},
    payload: { urlExtractionStatus: 'extracted', extractedUrl: 'https://docs.appian.com/suite/help/26.12/Card.html?a=1' },
  });
  assert.equal(officialUrl.mode, 'official_url');
  assert.equal(officialUrl.sources[0].url, 'https://docs.appian.com/suite/help/26.12/Card.html');
  assert.equal(officialUrl.sources[0].docVersion, '26.12');

  const restricted = buildGroundingTrace({ currentConfig: BASE_CONFIG, generateConfig: { tools: [{ googleSearch: {} }] }, payload: {} });
  assert.equal(restricted.mode, 'official_search_restricted');

  const openCfg = { ...BASE_CONFIG, officialDocs: { ...DEFAULT_OFFICIAL_DOCS, restrictToAllowedDomains: false } };
  const open = buildGroundingTrace({ currentConfig: openCfg, generateConfig: { tools: [{ googleSearch: {} }] }, payload: {} });
  assert.equal(open.mode, 'official_search_open');
});

test('shouldUseGoogleSearch prioriza texto Designer suficiente sobre googleSearch', () => {
  const designerSummary = 'a!cardLayout contents, link, height, style\ncontents (Any Type): Components displayed inside the card.';
  const shortSummary = 'a!cardLayout contents';
  assert.equal(shouldUseGoogleSearch(BASE_CONFIG, { mode: 'debug', debugReferenceSummary: designerSummary, urlFallbackRequired: true }), false);
  assert.equal(shouldUseGoogleSearch(BASE_CONFIG, { mode: 'debug', debugReferenceSummary: designerSummary, urlExtractionStatus: 'none' }), false);
  assert.equal(shouldUseGoogleSearch(BASE_CONFIG, { mode: 'debug', debugReferenceSummary: designerSummary, debugReference: { hasDesignerText: false }, urlFallbackRequired: true }), true);
  assert.equal(shouldUseGoogleSearch(BASE_CONFIG, { mode: 'debug', debugReferenceSummary: shortSummary, urlFallbackRequired: true }), true);
  assert.equal(shouldUseGoogleSearch(BASE_CONFIG, { mode: 'debug', debugReferenceSummary: designerSummary, detectedUrl: 'https://docs.appian.com/a', urlFallbackRequired: true }), true);
  assert.equal(shouldUseGoogleSearch(BASE_CONFIG, { mode: 'generate', prompt: 'a!cardLayout', debugReferenceSummary: designerSummary }), true);
  assert.equal(shouldUseGoogleSearch(BASE_CONFIG, { mode: 'debug', debugReferenceSummary: shortSummary, urlFallbackRequired: true }, { minContentChars: 10 }), false);
});

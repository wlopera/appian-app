import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OFFICIAL_DOCS_DEFAULTS } from '../config/uiConfig.js';
import {
  getGroundingModeBadge,
  isSafeExternalUrl,
  normalizeOfficialDocsState,
  parseAllowedDomainsText,
  validateOfficialDocsForm,
} from './officialDocsConfig.js';

const COMPONENTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'components');

function makeValidDocs(overrides = {}) {
  return { ...normalizeOfficialDocsState(null), ...overrides };
}

test('normalizeOfficialDocsState usa defaults y une dominios por línea', () => {
  const empty = normalizeOfficialDocsState(null);
  assert.equal(empty.enabled, true);
  assert.equal(empty.restrictToAllowedDomains, true);
  assert.equal(empty.fallbackToAnyVersion, true);
  assert.equal(empty.docPathSegment, OFFICIAL_DOCS_DEFAULTS.docPathSegment);
  assert.equal(empty.allowedDomainsText, OFFICIAL_DOCS_DEFAULTS.allowedDomains.join('\n'));

  const custom = normalizeOfficialDocsState({
    enabled: false,
    allowedDomains: ['https://a.appian.com', 'https://b.appian.com'],
    docPathSegment: '/docs/',
  });
  assert.equal(custom.enabled, false);
  assert.equal(custom.docPathSegment, '/docs/');
  assert.equal(custom.allowedDomainsText, 'https://a.appian.com\nhttps://b.appian.com');
});

test('parseAllowedDomainsText admite saltos de línea, comas y limpia vacíos', () => {
  const parsed = parseAllowedDomainsText(' https://docs.appian.com , \n\r\nhttps://community.appian.com/  ,');
  assert.deepEqual(parsed, ['https://docs.appian.com', 'https://community.appian.com/']);
});

test('validateOfficialDocsForm hace appianVersion opcional y valida formato', () => {
  const emptyVer = validateOfficialDocsForm({ appianVersion: '   ', officialDocs: makeValidDocs() });
  assert.equal(emptyVer.valid, true);
  assert.equal(emptyVer.appianVersion, null);

  const validVer = validateOfficialDocsForm({ appianVersion: ' 26.12 ', officialDocs: makeValidDocs() });
  assert.equal(validVer.valid, true);
  assert.equal(validVer.appianVersion, '26.12');

  const badVer = validateOfficialDocsForm({ appianVersion: '26.12 invalid', officialDocs: makeValidDocs() });
  assert.equal(badVer.valid, false);
  const longVer = validateOfficialDocsForm({ appianVersion: '1'.repeat(21), officialDocs: makeValidDocs() });
  assert.equal(longVer.valid, false);
});

test('validateOfficialDocsForm normaliza/deduplica dominios y rechaza valores inválidos', () => {
  const ok = validateOfficialDocsForm({
    appianVersion: '26.12',
    officialDocs: makeValidDocs({ allowedDomainsText: 'https://docs.appian.com/, https://docs.appian.com\nhttps://community.appian.com/' }),
  });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.officialDocs.allowedDomains, ['https://docs.appian.com', 'https://community.appian.com']);

  const badCases = [
    { allowedDomainsText: 'http://docs.appian.com' }, { allowedDomainsText: 'https://user:pass@docs.appian.com' },
    { allowedDomainsText: 'https://docs.appian.com/suite/help/' }, { allowedDomainsText: 'https://docs.appian.com?a=1' },
    { allowedDomainsText: '' }, { docPathSegment: 'suite/help/' },
    { docPathSegment: '/suite/help/?x=1' }, { docPathSegment: '/suite/help/#sec' },
    { docPathSegment: '/suite help/' },
  ];
  for (const override of badCases) {
    assert.equal(validateOfficialDocsForm({ appianVersion: '', officialDocs: makeValidDocs(override) }).valid, false, JSON.stringify(override));
  }
  const openEmpty = validateOfficialDocsForm({
    appianVersion: '',
    officialDocs: makeValidDocs({ restrictToAllowedDomains: false, allowedDomainsText: '' }),
  });
  assert.equal(openEmpty.valid, true);
  assert.deepEqual(openEmpty.officialDocs.allowedDomains, []);
});

test('getGroundingModeBadge e isSafeExternalUrl cubren los modos y protocolos', () => {
  assert.deepEqual(getGroundingModeBadge('official_search_restricted'), { label: 'Docs Oficiales Estricto', tone: 'info' });
  assert.deepEqual(getGroundingModeBadge('official_search_open'), { label: 'Docs Oficiales + Abierto', tone: 'warning' });
  assert.deepEqual(getGroundingModeBadge('official_url'), { label: 'URL Oficial', tone: 'info' });
  assert.deepEqual(getGroundingModeBadge('model_only'), { label: 'Solo Modelo', tone: 'neutral' });
  assert.deepEqual(getGroundingModeBadge('desconocido'), { label: 'Solo Modelo', tone: 'neutral' });

  assert.equal(isSafeExternalUrl('https://docs.appian.com/suite/help/26.12/'), true);
  assert.equal(isSafeExternalUrl('http://example.com'), true);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('no-es-url'), false);
});

test('invariantes Dual Theme, seguridad de enlaces y límites de líneas en componentes', () => {
  const limits = {
    'OfficialDocsConfigSection.jsx': 110,
    'GroundingTraceSection.jsx': 80,
    'GeminiTracePanel.jsx': 148,
    'ConfigModal.jsx': 150,
  };
  for (const [file, maxLines] of Object.entries(limits)) {
    const src = fs.readFileSync(path.join(COMPONENTS_DIR, file), 'utf8');
    assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(src), false, `${file} contiene color hex literal`);
    const lines = src.split('\n').length;
    assert.ok(lines <= maxLines, `${file} tiene ${lines} líneas (máx ${maxLines})`);
  }
  const traceSrc = fs.readFileSync(path.join(COMPONENTS_DIR, 'GroundingTraceSection.jsx'), 'utf8');
  assert.match(traceSrc, /target="_blank"/);
  assert.match(traceSrc, /rel="noopener noreferrer"/);
});

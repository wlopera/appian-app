import { useEffect, useState } from 'react';
import { APPIAN_VERSIONS, FORM, GEMINI_MODELS, OFFICIAL_DOCS_DEFAULTS, TIMING } from '../config/uiConfig';
import { updateConfig } from '../services/apiService';
import { normalizeOfficialDocsState, validateOfficialDocsForm } from '../utils/officialDocsConfig';
import EditableSelect from './EditableSelect';
import OfficialDocsConfigSection from './OfficialDocsConfigSection';
import { CloseIcon } from './UiIcons';

const EMPTY_FORM = {
  appianVersion: '',
  maxRequestsPerMinute: FORM.minRpm,
  autoTxtLineThreshold: FORM.minAutoTxtLines,
  aiModel: 'gemini-3.5-flash-lite',
  ttsRate: FORM.minTtsRate,
  apiKeyOverride: '',
  officialDocs: normalizeOfficialDocsState(null),
};

const INPUT_CLASS = 'theme-transition w-full rounded-[var(--radius-input)] border border-[var(--border-input)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]';
const SECONDARY_BTN = 'theme-transition cursor-pointer rounded-[var(--radius-btn-secondary)] border border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40';
const PRIMARY_BTN = 'theme-transition cursor-pointer rounded-[var(--radius-btn-primary)] bg-[var(--bg-btn-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-on-primary)] hover:bg-[var(--bg-btn-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40';

function toFormState(config) {
  if (!config) return EMPTY_FORM;
  return {
    appianVersion: config.appianVersion ?? '',
    maxRequestsPerMinute: config.maxRequestsPerMinute,
    autoTxtLineThreshold: config.autoTxtLineThreshold,
    aiModel: config.aiModel || 'gemini-3.5-flash-lite',
    ttsRate: config.ttsRate,
    apiKeyOverride: '',
    officialDocs: normalizeOfficialDocsState(config.officialDocs),
  };
}

function buildConfigPatch(form, validated, clearApiKey) {
  const patch = {
    appianVersion: validated.appianVersion,
    maxRequestsPerMinute: Number(form.maxRequestsPerMinute),
    autoTxtLineThreshold: Number(form.autoTxtLineThreshold),
    aiModel: form.aiModel.trim(),
    ttsRate: Number(form.ttsRate),
    officialDocs: validated.officialDocs,
  };
  if (clearApiKey) patch.apiKeyOverride = null;
  else if (form.apiKeyOverride.trim()) patch.apiKeyOverride = form.apiKeyOverride.trim();
  return patch;
}

function ConfigFields({ form, onChange, onOfficialDocsChange, onRestoreDomains }) {
  return (
    <div className="space-y-3">
      <EditableSelect label="Versión de Appian (opcional)" value={form.appianVersion} options={APPIAN_VERSIONS} placeholder="Ej. 26.12 (opcional — automático)" onChange={(v) => onChange('appianVersion', v)} />
      <EditableSelect label="Modelo Gemini (selecciona o escribe)" value={form.aiModel} options={GEMINI_MODELS} placeholder="Ej. gemini-3.5-flash-lite" onChange={(v) => onChange('aiModel', v)} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <NumberField label="Peticiones / min" value={form.maxRequestsPerMinute} min={FORM.minRpm} max={FORM.maxRpm} onChange={(v) => onChange('maxRequestsPerMinute', v)} />
        <NumberField label="Umbral Auto-TXT" value={form.autoTxtLineThreshold} min={FORM.minAutoTxtLines} max={FORM.maxAutoTxtLines} onChange={(v) => onChange('autoTxtLineThreshold', v)} />
        <NumberField label="Velocidad TTS" value={form.ttsRate} min={FORM.minTtsRate} max={FORM.maxTtsRate} step={FORM.ttsRateStep} onChange={(v) => onChange('ttsRate', v)} />
      </div>
      <TextField label="Clave API Gemini (solo escritura)" type="password" value={form.apiKeyOverride} onChange={(v) => onChange('apiKeyOverride', v)} />
      <OfficialDocsConfigSection officialDocs={form.officialDocs} onChange={onOfficialDocsChange} onRestoreDomains={onRestoreDomains} />
    </div>
  );
}

function ModalAlerts({ error, notice }) {
  return (
    <>
      {error && <p role="alert" className="mt-3 rounded-[var(--radius-input)] border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2 text-xs text-[var(--status-error)]">{error}</p>}
      {notice && <p role="status" className="mt-3 rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-medium text-[var(--status-idle)]">{notice}</p>}
    </>
  );
}

export default function ConfigModal({ config, onClose, onSaved }) {
  const [form, setForm] = useState(() => toFormState(config));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const handleKeyDown = (event) => { if (event.key === 'Escape' && !saving) onClose(); };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  const change = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));
  const changeOfficialDocs = (field, value) => setForm((prev) => ({ ...prev, officialDocs: { ...prev.officialDocs, [field]: value } }));
  const restoreDomains = () => changeOfficialDocs('allowedDomainsText', OFFICIAL_DOCS_DEFAULTS.allowedDomains.join('\n'));

  const save = async (clearApiKey = false) => {
    const validation = validateOfficialDocsForm(form);
    if (!validation.valid) { setError(validation.error); setNotice(''); return; }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await updateConfig(buildConfigPatch(form, validation, clearApiKey));
      if (!result.ok) { setError(result.message); return; }
      setForm((prev) => ({ ...prev, apiKeyOverride: '' }));
      setNotice('Ajustes guardados.');
      onSaved?.(result.body);
      setTimeout(onClose, TIMING.messageAutoHideMs);
    } catch (caught) { setError(`No se pudieron guardar los ajustes: ${caught.message}`); } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-modal-backdrop)] p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="config-modal-title" className="theme-transition max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[var(--radius-card)] border border-[var(--border-card)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-popover)]">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="config-modal-title" className="text-base font-semibold text-[var(--text-primary)]">Ajustes</h2>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Cerrar ajustes" className="theme-transition flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-btn-secondary)] text-[var(--text-secondary)] hover:bg-[var(--bg-btn-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:opacity-40"><CloseIcon className="h-4 w-4" /></button>
        </div>
        <ConfigFields form={form} onChange={change} onOfficialDocsChange={changeOfficialDocs} onRestoreDomains={restoreDomains} />
        <ModalAlerts error={error} notice={notice} />
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => save(true)} disabled={saving} className={SECONDARY_BTN}>Limpiar clave</button>
          <button type="button" onClick={onClose} disabled={saving} className={SECONDARY_BTN}>Cancelar</button>
          <button type="button" onClick={() => save(false)} disabled={saving} className={PRIMARY_BTN}>{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  );
}

function NumberField({ label, value, min, max, step = 1, onChange }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">{label}</span>
      <input type="number" value={value} min={min} max={max} step={step} onChange={(e) => onChange(e.target.value)} className={INPUT_CLASS} />
    </label>
  );
}

function TextField({ label, value, type = 'text', maxLength, onChange }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">{label}</span>
      <input type={type} value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} className={INPUT_CLASS} />
    </label>
  );
}

import { useEffect, useState } from 'react';
import { FORM, TIMING } from '../config/uiConfig';
import { updateConfig } from '../services/apiService';
import EditableSelect from './EditableSelect';
import { CloseIcon } from './UiIcons';

const APPIAN_VERSIONS = ['26.9', '26.3', '26.2', '26.1', '25.4', '25.3', '25.2', '25.1', '24.4'];
const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-2.5-flash',
];

const EMPTY_FORM = {
  appianVersion: '26.9',
  maxRequestsPerMinute: FORM.minRpm,
  autoTxtLineThreshold: FORM.minAutoTxtLines,
  aiModel: 'gemini-3.5-flash-lite',
  ttsRate: FORM.minTtsRate,
  apiKeyOverride: '',
};

const INPUT_CLASS =
  'theme-transition w-full rounded-[var(--radius-input)] border border-[var(--border-input)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]';
const SECONDARY_BTN =
  'theme-transition cursor-pointer rounded-[var(--radius-btn-secondary)] border border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40';
const PRIMARY_BTN =
  'theme-transition cursor-pointer rounded-[var(--radius-btn-primary)] bg-[var(--bg-btn-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-on-primary)] hover:bg-[var(--bg-btn-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40';

function toFormState(config) {
  return config
    ? {
      appianVersion: config.appianVersion || '26.9',
      maxRequestsPerMinute: config.maxRequestsPerMinute,
      autoTxtLineThreshold: config.autoTxtLineThreshold,
      aiModel: config.aiModel || 'gemini-3.5-flash-lite',
      ttsRate: config.ttsRate,
      apiKeyOverride: '',
    }
    : EMPTY_FORM;
}

function buildConfigPatch(form, clearApiKey) {
  const patch = {
    appianVersion: (form.appianVersion || '26.9').trim(),
    maxRequestsPerMinute: Number(form.maxRequestsPerMinute),
    autoTxtLineThreshold: Number(form.autoTxtLineThreshold),
    aiModel: form.aiModel.trim(),
    ttsRate: Number(form.ttsRate),
  };
  if (clearApiKey) patch.apiKeyOverride = null;
  else if (form.apiKeyOverride.trim()) patch.apiKeyOverride = form.apiKeyOverride.trim();
  return patch;
}

function ConfigFields({ form, onChange }) {
  return (
    <div className="space-y-3">
      <EditableSelect label="Versión de Appian (selecciona o escribe)" value={form.appianVersion} options={APPIAN_VERSIONS} placeholder="Ej. 26.9" onChange={(v) => onChange('appianVersion', v)} />
      <EditableSelect label="Modelo Gemini (selecciona o escribe)" value={form.aiModel} options={GEMINI_MODELS} placeholder="Ej. gemini-3.5-flash-lite" onChange={(v) => onChange('aiModel', v)} />
      <NumberField label="Peticiones por minuto" value={form.maxRequestsPerMinute} min={FORM.minRpm} max={FORM.maxRpm} onChange={(v) => onChange('maxRequestsPerMinute', v)} />
      <NumberField label="Umbral Auto-TXT (líneas)" value={form.autoTxtLineThreshold} min={FORM.minAutoTxtLines} max={FORM.maxAutoTxtLines} onChange={(v) => onChange('autoTxtLineThreshold', v)} />
      <NumberField label="Velocidad TTS" value={form.ttsRate} min={FORM.minTtsRate} max={FORM.maxTtsRate} step={FORM.ttsRateStep} onChange={(v) => onChange('ttsRate', v)} />
      <TextField label="Clave API Gemini (solo escritura)" type="password" value={form.apiKeyOverride} onChange={(v) => onChange('apiKeyOverride', v)} />
    </div>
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

  const save = async (clearApiKey = false) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await updateConfig(buildConfigPatch(form, clearApiKey));
      if (!result.ok) { setError(result.message); return; }
      setForm((prev) => ({ ...prev, apiKeyOverride: '' }));
      setNotice('Ajustes guardados.');
      onSaved?.(result.body);
      setTimeout(onClose, TIMING.messageAutoHideMs);
    } catch (caught) {
      setError(`No se pudieron guardar los ajustes: ${caught.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-modal-backdrop)] p-4 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="config-modal-title"
        className="theme-transition w-full max-w-md rounded-[var(--radius-card)] border border-[var(--border-card)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-popover)]"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="config-modal-title" className="text-base font-semibold text-[var(--text-primary)]">Ajustes</h2>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Cerrar ajustes" className="theme-transition flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-btn-secondary)] text-[var(--text-secondary)] hover:bg-[var(--bg-btn-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:opacity-40">
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
        <ConfigFields form={form} onChange={change} />
        {error && <p role="alert" className="mt-3 rounded-[var(--radius-input)] border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2 text-xs text-[var(--status-error)]">{error}</p>}
        {notice && <p role="status" className="mt-3 rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs font-medium text-[var(--status-idle)]">{notice}</p>}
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

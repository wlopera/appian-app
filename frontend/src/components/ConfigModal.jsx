import { useState } from 'react';
import { FORM, TIMING } from '../config/uiConfig';
import { updateConfig } from '../services/apiService';

const APPIAN_VERSIONS = ['26.9', '26.3', '26.2', '26.1', '25.4', '25.3', '25.2', '25.1', '24.4'];

const EMPTY_FORM = {
  appianVersion: '26.9',
  maxRequestsPerMinute: FORM.minRpm,
  autoTxtLineThreshold: FORM.minAutoTxtLines,
  aiModel: '',
  ttsRate: FORM.minTtsRate,
  apiKeyOverride: '',
};

function toFormState(config) {
  return config
    ? {
      appianVersion: config.appianVersion || '26.9',
      maxRequestsPerMinute: config.maxRequestsPerMinute,
      autoTxtLineThreshold: config.autoTxtLineThreshold,
      aiModel: config.aiModel || '',
      ttsRate: config.ttsRate,
      apiKeyOverride: '',
    }
    : EMPTY_FORM;
}

export default function ConfigModal({ config, onClose, onSaved }) {
  const [form, setForm] = useState(() => toFormState(config));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const change = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const save = async (clearApiKey = false) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const patch = {
        appianVersion: (form.appianVersion || '26.9').trim(),
        maxRequestsPerMinute: Number(form.maxRequestsPerMinute),
        autoTxtLineThreshold: Number(form.autoTxtLineThreshold),
        aiModel: form.aiModel.trim(),
        ttsRate: Number(form.ttsRate),
      };
      if (clearApiKey) patch.apiKeyOverride = null;
      else if (form.apiKeyOverride.trim()) patch.apiKeyOverride = form.apiKeyOverride.trim();
      const result = await updateConfig(patch);
      if (!result.ok) {
        setError(result.message);
        return;
      }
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <h2 className="mb-4 text-lg font-semibold text-slate-100">Ajustes</h2>
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block text-slate-300">Versión de Appian (selecciona o escribe)</span>
            <input type="text" list="appian-versions" value={form.appianVersion} onChange={(e) => change('appianVersion', e.target.value)} placeholder="Ej. 26.9" className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100" />
            <datalist id="appian-versions">
              {APPIAN_VERSIONS.map((ver) => <option key={ver} value={ver} />)}
            </datalist>
          </label>
          <NumberField label="Peticiones por minuto" value={form.maxRequestsPerMinute} min={FORM.minRpm} max={FORM.maxRpm} onChange={(v) => change('maxRequestsPerMinute', v)} />
          <NumberField label="Umbral Auto-TXT (líneas)" value={form.autoTxtLineThreshold} min={FORM.minAutoTxtLines} max={FORM.maxAutoTxtLines} onChange={(v) => change('autoTxtLineThreshold', v)} />
          <TextField label="Modelo Gemini" value={form.aiModel} maxLength={FORM.aiModelMaxLength} onChange={(v) => change('aiModel', v)} />
          <NumberField label="Velocidad TTS" value={form.ttsRate} min={FORM.minTtsRate} max={FORM.maxTtsRate} step={FORM.ttsRateStep} onChange={(v) => change('ttsRate', v)} />
          <TextField label="Clave API Gemini (solo escritura)" type="password" value={form.apiKeyOverride} onChange={(v) => change('apiKeyOverride', v)} />
        </div>
        {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}
        {notice && <p className="mt-3 text-sm text-emerald-400">{notice}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => save(true)} disabled={saving} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800 disabled:opacity-50">Limpiar clave</button>
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800 disabled:opacity-50">Cancelar</button>
          <button type="button" onClick={() => save(false)} disabled={saving} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium hover:bg-sky-500 disabled:opacity-50">{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  );
}

function NumberField({ label, value, min, max, step = 1, onChange }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-slate-300">{label}</span>
      <input type="number" value={value} min={min} max={max} step={step} onChange={(e) => onChange(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100" />
    </label>
  );
}

function TextField({ label, value, type = 'text', maxLength, onChange }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-slate-300">{label}</span>
      <input type={type} value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100" />
    </label>
  );
}

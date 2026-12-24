import { useState } from 'react';
import { TIMING } from '../config/uiConfig';

export default function CodeEditorBox({ code, label = 'Código SAIL' }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const copy = async () => {
    setError('');
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), TIMING.copyFeedbackMs);
    } catch {
      setError('No se pudo copiar al portapapeles.');
    }
  };

  return (
    <div className="mt-3">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</span>
        <button type="button" onClick={copy} disabled={!code} className="rounded border border-slate-600 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40">
          {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <pre className="max-h-96 overflow-auto rounded-lg border border-slate-700 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-200">
        <code>{code}</code>
      </pre>
      {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
    </div>
  );
}

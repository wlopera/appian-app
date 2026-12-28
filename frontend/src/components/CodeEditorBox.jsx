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
      <div className="theme-transition overflow-hidden rounded-[var(--radius-input)] border border-[var(--border-input)] bg-[var(--bg-code)]">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            {label}
          </span>
          {Boolean(code) && (
            <button
              type="button"
              onClick={copy}
              className="theme-transition inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-btn-secondary)] border border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              <span>{copied ? 'Copiado' : 'Copiar Respuesta'}</span>
              {!copied && <span className="text-[var(--text-secondary)]">↵</span>}
            </button>
          )}
        </div>
        <pre className="max-h-96 overflow-auto p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
          <code>{code}</code>
        </pre>
      </div>
      {error && <p className="mt-1.5 text-xs text-[var(--status-error)]">{error}</p>}
    </div>
  );
}

import DebugReferenceInput from './DebugReferenceInput';
import { BugIcon } from './UiIcons';

function DebugBannerHeader({ debugContext, disabled, onCancel }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="flex min-w-0 items-start gap-2">
        <BugIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-info)]" />
        <div className="min-w-0">
          <p className="font-semibold text-[var(--status-info)]">
            Modo Depuración activo · Iteración #{debugContext.iteration}
          </p>
          {debugContext.previousExplanation && (
            <p className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]" title={debugContext.previousExplanation}>
              {debugContext.previousExplanation}
            </p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onCancel}
        disabled={disabled}
        aria-label="Cancelar modo depuración"
        title="Salir del modo depuración sin borrar el texto"
        className="theme-transition shrink-0 cursor-pointer rounded-[var(--radius-btn-secondary)] px-1.5 py-0.5 text-sm leading-none text-[var(--text-secondary)] hover:bg-[var(--bg-btn-secondary-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40"
      >
        ×
      </button>
    </div>
  );
}

export default function DebugModeBanner({ debugContext, disabled, onDocReferenceChange, onCancel }) {
  if (!debugContext) return null;
  const sessionKey = `${debugContext.iteration}:${debugContext.previousCode}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="theme-transition mb-3 rounded-[var(--radius-input)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-3 py-2 text-xs"
    >
      <DebugBannerHeader debugContext={debugContext} disabled={disabled} onCancel={onCancel} />
      {onDocReferenceChange && (
        <DebugReferenceInput
          key={sessionKey}
          value={debugContext.docReference || ''}
          disabled={disabled}
          onChange={onDocReferenceChange}
        />
      )}
    </div>
  );
}

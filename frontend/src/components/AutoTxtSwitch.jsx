export default function AutoTxtSwitch({ checked, disabled, onToggle }) {
  const isChecked = Boolean(checked);
  const buttonState = isChecked
    ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
    : 'border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)]';
  const trackState = isChecked
    ? 'border-[var(--status-warning-border)] bg-[var(--status-warning)]'
    : 'border-[var(--border-subtle)] bg-[var(--bg-input)]';
  const thumbState = isChecked
    ? 'translate-x-3.5 bg-[var(--bg-card)]'
    : 'translate-x-0.5 bg-[var(--text-secondary)]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isChecked}
      disabled={disabled}
      onClick={() => onToggle?.(!isChecked)}
      title="Forzar empaquetado Auto-TXT al enviar"
      className={`theme-transition inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-btn-secondary)] border px-3 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40 ${buttonState}`}
    >
      <span aria-hidden="true" className={`theme-transition inline-flex h-4 w-7 shrink-0 items-center rounded-full border ${trackState}`}>
        <span className={`inline-block h-2.5 w-2.5 rounded-full motion-safe:transition-transform ${thumbState}`} />
      </span>
      <span>Auto-TXT</span>
    </button>
  );
}

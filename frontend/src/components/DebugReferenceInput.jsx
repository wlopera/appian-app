import { useId, useState } from 'react';
import { DEBUG_REFERENCE_UI } from '../config/uiConfig';
import { detectDebugReferenceSignals } from '../utils/debugSession';

const TOGGLE_BTN_CLASS =
  'theme-transition inline-flex cursor-pointer items-center rounded-[var(--radius-btn-secondary)] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40';
const CLEAR_BTN_CLASS =
  'theme-transition shrink-0 cursor-pointer rounded-[var(--radius-btn-secondary)] px-1.5 py-0.5 text-sm leading-none text-[var(--text-secondary)] hover:bg-[var(--bg-btn-secondary-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40';
const BADGE_CLASS =
  'rounded-[var(--radius-chip)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--status-info)]';
const TEXTAREA_CLASS =
  'theme-transition w-full resize-y rounded-[var(--radius-input)] border border-[var(--border-input)] bg-[var(--bg-input)] p-2.5 font-mono text-xs leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] disabled:opacity-60';

function ReferenceSignalBadges({ signals }) {
  if (!signals.hasUrl && !signals.hasSignature) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {signals.hasUrl && <span className={BADGE_CLASS}>{DEBUG_REFERENCE_UI.urlDetectedBadge}</span>}
      {signals.hasSignature && <span className={BADGE_CLASS}>{DEBUG_REFERENCE_UI.signatureDetectedBadge}</span>}
    </div>
  );
}

export default function DebugReferenceInput({ value = '', disabled = false, onChange }) {
  const [expanded, setExpanded] = useState(false);
  const textareaId = useId();
  const isOpen = expanded || Boolean(value);
  const signals = detectDebugReferenceSignals(value);

  const handleClear = () => {
    onChange?.('');
    setExpanded(false);
  };

  if (!isOpen) {
    return (
      <div className="mt-2 border-t border-[var(--status-info-border)] pt-2">
        <button type="button" onClick={() => setExpanded(true)} disabled={disabled} className={TOGGLE_BTN_CLASS}>
          {DEBUG_REFERENCE_UI.toggleLabel}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-2 space-y-1.5 border-t border-[var(--status-info-border)] pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={textareaId} className="text-[11px] font-medium text-[var(--text-primary)]">
            {DEBUG_REFERENCE_UI.label}
          </label>
          <ReferenceSignalBadges signals={signals} />
        </div>
        <button type="button" onClick={handleClear} disabled={disabled} aria-label={DEBUG_REFERENCE_UI.clearLabel} title={DEBUG_REFERENCE_UI.clearLabel} className={CLEAR_BTN_CLASS}>
          ×
        </button>
      </div>
      <textarea
        id={textareaId}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={DEBUG_REFERENCE_UI.placeholder}
        rows={DEBUG_REFERENCE_UI.rows}
        disabled={disabled}
        className={TEXTAREA_CLASS}
      />
    </div>
  );
}

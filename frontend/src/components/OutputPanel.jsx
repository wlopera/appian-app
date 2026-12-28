import { QUICK_PROMPTS } from '../config/uiConfig';
import { getUrlExtractionBadge } from '../utils/debugSession';
import CodeEditorBox from './CodeEditorBox';
import { BugIcon, CodeIcon, VolumeIcon } from './UiIcons';

const URL_BADGE_TONES = Object.freeze({
  info: 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]',
  warning: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  error: 'border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error)]',
});

function UrlStatusBadge({ meta }) {
  const badge = getUrlExtractionBadge(meta);
  if (!badge) return null;
  const toneClass = URL_BADGE_TONES[badge.tone] || URL_BADGE_TONES.info;
  return (
    <span
      title={badge.title}
      className={`rounded-[var(--radius-chip)] border px-2.5 py-0.5 text-xs font-medium ${toneClass}`}
    >
      {badge.label}
    </span>
  );
}

function EmptyOutputState({ onSelectPrompt }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12 text-center">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-secondary)]">
        <CodeIcon className="h-6 w-6" />
      </span>
      <p className="max-w-xs text-sm leading-relaxed text-[var(--text-secondary)]">
        Envía una instrucción para generar la explicación y el código SAIL.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {QUICK_PROMPTS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectPrompt?.(item.prompt)}
            className="theme-transition cursor-pointer rounded-[var(--radius-btn-secondary)] border border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function OutputActions({ result, media, onStartDebug, isDebugActive, isLoading }) {
  const activeClass = 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]';
  const idleClass = 'border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)]';
  const btnBase = 'theme-transition inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-btn-secondary)] border px-3 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40';
  const canDebug = Boolean(result.codeOutput) && typeof onStartDebug === 'function';

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canDebug && (
        <button
          type="button"
          onClick={onStartDebug}
          disabled={isLoading}
          aria-pressed={Boolean(isDebugActive)}
          className={`${btnBase} ${isDebugActive ? activeClass : idleClass}`}
        >
          <BugIcon className="h-3.5 w-3.5" />
          <span>Depurar / Corregir</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => media.toggleSpeech(result.spokenSummary)}
        disabled={!result.spokenSummary}
        className={`${btnBase} ${media.isSpeaking ? activeClass : idleClass}`}
      >
        <VolumeIcon className="h-3.5 w-3.5" />
        <span>{media.isSpeaking ? 'Detener voz' : 'Escuchar'}</span>
      </button>
    </div>
  );
}

export default function OutputPanel({
  result, meta, media, rateLimit, onSelectPrompt, onStartDebug, isDebugActive, isLoading,
}) {
  const hasBadges = Boolean(result?.usedAutoTxt || getUrlExtractionBadge(meta));

  return (
    <section className="theme-transition flex flex-col rounded-[var(--radius-card)] border border-[var(--border-card)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">Salida</h2>
        {rateLimit && (
          <span className={`text-xs ${rateLimit.remaining === 0 ? 'font-medium text-[var(--status-warning)]' : 'text-[var(--text-secondary)]'}`}>
            Cuota: {rateLimit.remaining}/{rateLimit.limit}
          </span>
        )}
      </div>
      {!result ? (
        <EmptyOutputState onSelectPrompt={onSelectPrompt} />
      ) : (
        <div className="flex flex-1 flex-col">
          {hasBadges && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {result.usedAutoTxt && (
                <span className="rounded-[var(--radius-chip)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--status-warning)]">
                  Auto-TXT utilizado
                </span>
              )}
              <UrlStatusBadge meta={meta} />
            </div>
          )}
          <div className="theme-transition rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-input)] p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Explicación hablada
              </span>
              <OutputActions result={result} media={media} onStartDebug={onStartDebug} isDebugActive={isDebugActive} isLoading={isLoading} />
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
              {result.spokenSummary}
            </p>
          </div>
          <CodeEditorBox code={result.codeOutput} />
        </div>
      )}
    </section>
  );
}

import { QUICK_PROMPTS } from '../config/uiConfig';
import CodeEditorBox from './CodeEditorBox';
import { CodeIcon, VolumeIcon } from './UiIcons';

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

export default function OutputPanel({ result, media, rateLimit, onSelectPrompt }) {
  const ttsButtonClass = media.isSpeaking
    ? 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]'
    : 'border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)]';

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
          {result.usedAutoTxt && (
            <span className="mb-3 w-fit rounded-[var(--radius-chip)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--status-warning)]">
              Auto-TXT utilizado
            </span>
          )}
          <div className="theme-transition rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-input)] p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Explicación hablada
              </span>
              <button
                type="button"
                onClick={() => media.toggleSpeech(result.spokenSummary)}
                disabled={!result.spokenSummary}
                className={`theme-transition inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-btn-secondary)] border px-3 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40 ${ttsButtonClass}`}
              >
                <VolumeIcon className="h-3.5 w-3.5" />
                <span>{media.isSpeaking ? 'Detener voz' : 'Escuchar'}</span>
              </button>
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

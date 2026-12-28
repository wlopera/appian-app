import { useState } from 'react';
import { HISTORY_UI, PROCESS_MODES, TIMING, URL_STATUS_BADGES } from '../config/uiConfig';
import { formatImageSize } from '../utils/imagePreview';
import { STORY_TURN_STATUS } from '../utils/storyHistory';
import GeminiTracePanel from './GeminiTracePanel';
import { CheckIcon, ChevronIcon, CopyIcon } from './UiIcons';

const TONE_CLASS = Object.freeze({
  info: 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]',
  warning: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  error: 'border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error)]',
  neutral: 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]',
});
const CHIP_BASE = 'rounded-[var(--radius-chip)] border px-2 py-0.5 text-[11px] font-medium';
const COPY_BTN = 'theme-transition inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-btn-secondary)] border border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]';

function formatTurnTime(value) {
  if (!value) return '';
  if (/^\d{2}:\d{2}:\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleTimeString('es-ES', { hour12: false });
}

function isLongPrompt(prompt) {
  const text = String(prompt || '');
  return text.length > HISTORY_UI.promptCollapseChars || text.split('\n').length > HISTORY_UI.promptCollapseLines;
}

function getCollapsedPrompt(prompt) {
  const lines = String(prompt || '').split('\n').slice(0, HISTORY_UI.promptCollapseLines).join('\n');
  return `${lines.length > HISTORY_UI.promptCollapseChars ? lines.slice(0, HISTORY_UI.promptCollapseChars) : lines}…`;
}

function UserTurnBubble({ turn, onOpenImage }) {
  const [expanded, setExpanded] = useState(false);
  const long = isLongPrompt(turn.prompt);
  const isDebug = turn.mode === PROCESS_MODES.debug;
  const shown = long && !expanded ? getCollapsedPrompt(turn.prompt) : turn.prompt;
  return (
    <div className="ml-auto w-full max-w-[85%] rounded-[var(--radius-input)] border border-[var(--border-input)] bg-[var(--bg-input)] p-3.5">
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className={`${CHIP_BASE} ${isDebug ? TONE_CLASS.info : TONE_CLASS.neutral}`}>{isDebug ? `Depuración #${turn.debugIteration}` : 'Nueva consulta'}</span>
        {turn.usedAutoTxt && <span className={`${CHIP_BASE} ${TONE_CLASS.warning}`}>Auto-TXT</span>}
        {turn.detectedUrl && <span title={turn.detectedUrl} className={`${CHIP_BASE} ${TONE_CLASS.neutral} max-w-[260px] truncate font-mono`}>{turn.detectedUrl}</span>}
      </div>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--text-primary)]">{shown}</p>
      {long && (
        <button type="button" onClick={() => setExpanded((p) => !p)} className="theme-transition mt-1.5 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
          <span>{expanded ? 'Ocultar' : 'Ver completo'}</span>
          <ChevronIcon className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
      )}
      {turn.image?.url && (
        <button type="button" onClick={() => onOpenImage?.(turn.image)} className="theme-transition mt-2.5 flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 pr-3 text-left hover:bg-[var(--bg-btn-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
          <img src={turn.image.url} alt={turn.image.name || 'Imagen adjunta'} className="h-20 w-28 shrink-0 rounded-lg object-cover" />
          <div className="min-w-0">
            <span className="block truncate text-xs font-medium text-[var(--text-primary)]">{turn.image.name || 'imagen'}</span>
            <span className="block text-[11px] text-[var(--text-secondary)]">{formatImageSize(turn.image.sizeBytes)} · Ampliar</span>
          </div>
        </button>
      )}
    </div>
  );
}

function SailCodeCard({ code }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const handleCopy = async () => {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), TIMING.copyFeedbackMs);
    } catch {
      setCopyError('No se pudo copiar.');
    }
  };
  return (
    <div className="mt-2.5 overflow-hidden rounded-[var(--radius-input)] border border-[var(--border-input)] bg-[var(--bg-code)]">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3 py-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">Código SAIL</span>
        <div className="flex items-center gap-2">
          {copyError && <span className="text-[11px] text-[var(--status-error)]">{copyError}</span>}
          <button type="button" onClick={handleCopy} className={COPY_BTN}>
            {copied ? <CheckIcon className="h-3 w-3" /> : <CopyIcon className="h-3 w-3" />}
            <span>{copied ? HISTORY_UI.copiedLabel : HISTORY_UI.copyCodeLabel}</span>
          </button>
        </div>
      </div>
      <pre className="max-h-72 overflow-auto p-3 font-mono text-xs leading-relaxed text-[var(--text-primary)]"><code>{code}</code></pre>
    </div>
  );
}

function AssistantTurnBody({ turn }) {
  if (turn.status === STORY_TURN_STATUS.pending) {
    return (
      <div className="flex items-center gap-2 py-1 text-xs text-[var(--text-secondary)]">
        <span className="h-2 w-2 animate-pulse rounded-full" style={{ backgroundColor: 'var(--status-loading)' }} />
        <span>{HISTORY_UI.pendingLabel}</span>
      </div>
    );
  }
  if (turn.status === STORY_TURN_STATUS.error) {
    const httpLabel = turn.error?.httpStatus ? `HTTP ${turn.error.httpStatus}` : 'Error de red';
    return (
      <div role="alert" className="rounded-[var(--radius-input)] border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2 text-xs text-[var(--status-error)]">
        <p className="font-semibold">{httpLabel}{turn.error?.statusCode ? ` · ${turn.error.statusCode}` : ''}</p>
        <p className="mt-0.5 whitespace-pre-wrap break-words">{turn.error?.message || 'Error inesperado.'}</p>
      </div>
    );
  }
  return (
    <>
      {turn.response?.spokenSummary && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--text-primary)]">{turn.response.spokenSummary}</p>}
      {turn.response?.codeOutput && <SailCodeCard code={turn.response.codeOutput} />}
    </>
  );
}

export default function HistoryTurnCard({ turn, onOpenImage }) {
  const isError = turn.status === STORY_TURN_STATUS.error;
  const isPending = turn.status === STORY_TURN_STATUS.pending;
  const urlBadge = URL_STATUS_BADGES[turn.response?.urlExtractionStatus] || null;
  const statusClass = isError ? 'text-[var(--status-error)]' : isPending ? 'text-[var(--status-loading)]' : 'text-[var(--status-idle)]';
  return (
    <article className="space-y-2.5 border-b border-[var(--border-subtle)] pb-5 last:border-b-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
        <span className="font-semibold text-[var(--text-primary)]">Turno #{turn.turnNumber}</span>
        <div className="flex items-center gap-2">
          <span className={`font-medium ${statusClass}`}>{isPending ? 'En curso' : isError ? 'Error' : 'Completado'}</span>
          <span>{formatTurnTime(turn.createdAt)}</span>
        </div>
      </div>
      <UserTurnBubble turn={turn} onOpenImage={onOpenImage} />
      <div className="mr-auto w-full max-w-[94%] rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3.5">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-[var(--text-primary)]">Gemini</span>
          {turn.geminiTrace?.fromCache && <span className={`${CHIP_BASE} ${TONE_CLASS.info}`}>Caché</span>}
          {urlBadge && <span title={urlBadge.title} className={`${CHIP_BASE} ${TONE_CLASS[urlBadge.tone] || TONE_CLASS.info}`}>{urlBadge.label}</span>}
        </div>
        <AssistantTurnBody turn={turn} />
        {!isPending && <GeminiTracePanel turn={turn} />}
      </div>
    </article>
  );
}

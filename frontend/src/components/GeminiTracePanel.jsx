import { useState } from 'react';
import { HISTORY_UI, TIMING } from '../config/uiConfig';
import { formatImageSize } from '../utils/imagePreview';
import { formatTechnicalTraceForCopy } from '../utils/storyHistory';
import { CheckIcon, ChevronIcon, CopyIcon, ImageIcon } from './UiIcons';
import GroundingTraceSection from './GroundingTraceSection';

const CODE_PRE_CLASS =
  'max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-[var(--radius-input)] border border-[var(--border-input)] bg-[var(--bg-code)] p-3 font-mono text-xs leading-relaxed text-[var(--text-primary)]';
const COPY_BTN_CLASS =
  'theme-transition inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-btn-secondary)] border border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]';

function buildMetaEntries(trace) {
  return [
    { key: 'model', label: 'Modelo', value: trace.model || '-' },
    { key: 'appianVersion', label: 'Appian', value: trace.appianVersion || 'auto' },
    { key: 'temperature', label: 'Temperatura', value: String(trace.temperature ?? '-') },
    { key: 'mode', label: 'Modo', value: trace.mode || '-' },
    { key: 'fromCache', label: 'Caché', value: trace.fromCache ? 'Sí' : 'No', tone: trace.fromCache ? 'info' : '' },
    { key: 'fallback', label: 'googleSearch', value: trace.usedGoogleSearchFallback ? 'Sí' : 'No', tone: trace.usedGoogleSearchFallback ? 'warning' : '' },
    { key: 'urlStatus', label: 'URL', value: trace.urlExtractionStatus || 'none' },
    { key: 'autoTxt', label: 'Auto-TXT', value: trace.usedAutoTxt ? 'Sí' : 'No' },
    { key: 'attempts', label: 'Intentos', value: String(trace.attempts ?? '-') },
    { key: 'durationMs', label: 'Duración', value: `${trace.durationMs ?? '-'} ms` },
    { key: 'timestamp', label: 'Timestamp', value: trace.timestamp || '-' },
  ];
}

function getMetaToneClass(tone) {
  if (tone === 'info') return 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]';
  if (tone === 'warning') return 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]';
  return 'border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)]';
}

function TraceMetaGrid({ trace }) {
  return (
    <dl className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
      {buildMetaEntries(trace).map((item) => (
        <div key={item.key} className={`rounded-[var(--radius-chip)] border px-2.5 py-1.5 ${getMetaToneClass(item.tone)}`}>
          <dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--text-secondary)]">{item.label}</dt>
          <dd className="truncate font-mono text-xs">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function TracePartsList({ parts }) {
  if (!Array.isArray(parts) || parts.length === 0) {
    return <p className="text-xs text-[var(--text-secondary)]">Sin parts registradas.</p>;
  }
  return (
    <div className="space-y-2">
      {parts.map((part, idx) => (part?.kind === 'image' ? (
        <div key={`img-${idx}`} className="flex flex-wrap items-center gap-2 rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)]">
          <ImageIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          <span className="font-semibold">Imagen</span>
          <span className="font-mono text-[var(--text-secondary)]">{part.mimeType}</span>
          <span className="text-[var(--text-secondary)]">{formatImageSize(part.bytes)} ({part.bytes} B)</span>
          <span className="font-mono text-[var(--text-secondary)]">base64Length: {part.base64Length}</span>
        </div>
      ) : (
        <div key={`txt-${idx}`} className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
            <span className="font-semibold uppercase tracking-wide">Part #{idx + 1} · text</span>
            <span>{part?.charCount ?? String(part?.text || '').length} chars</span>
            {part?.truncated && <span className="rounded-[var(--radius-chip)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--status-warning)]">truncado</span>}
          </div>
          <pre className={CODE_PRE_CLASS}>{part?.text || ''}</pre>
        </div>
      )))}
    </div>
  );
}

function CopyTraceButton({ turn }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');

  const handleCopy = async () => {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(formatTechnicalTraceForCopy(turn));
      setCopied(true);
      setTimeout(() => setCopied(false), TIMING.copyFeedbackMs);
    } catch {
      setCopyError('No se pudo copiar.');
    }
  };

  return (
    <div className="flex items-center gap-2">
      {copyError && <span className="text-[11px] text-[var(--status-error)]">{copyError}</span>}
      <button type="button" onClick={handleCopy} className={COPY_BTN_CLASS}>
        {copied ? <CheckIcon className="h-3 w-3" /> : <CopyIcon className="h-3 w-3" />}
        <span>{copied ? HISTORY_UI.copiedLabel : HISTORY_UI.copyTraceLabel}</span>
      </button>
    </div>
  );
}

function TraceDetails({ trace }) {
  return (
    <div className="space-y-3">
      <TraceMetaGrid trace={trace} />
      <GroundingTraceSection grounding={trace.grounding} debugReference={trace.debugReference} />
      <div className="space-y-1">
        <span className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">systemInstruction</span>
        <pre className={CODE_PRE_CLASS}>{trace.systemInstruction || '(vacío)'}</pre>
      </div>
      <div className="space-y-1.5">
        <span className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">parts ({Array.isArray(trace.parts) ? trace.parts.length : 0})</span>
        <TracePartsList parts={trace.parts} />
      </div>
    </div>
  );
}

export default function GeminiTracePanel({ turn }) {
  const [open, setOpen] = useState(false);
  const toggleClass = 'theme-transition flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-btn-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]';

  return (
    <div className="mt-2.5 overflow-hidden rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-card)]">
      <button type="button" onClick={() => setOpen((prev) => !prev)} aria-expanded={open} className={toggleClass}>
        <span>{HISTORY_UI.traceAccordionLabel}</span>
        <ChevronIcon className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-[var(--border-subtle)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">Inspector técnico</span>
            <CopyTraceButton turn={turn} />
          </div>
          {turn?.geminiTrace ? (
            <TraceDetails trace={turn.geminiTrace} />
          ) : (
            <p className="rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-secondary)]">
              No hay traza del backend disponible para este intento (por ejemplo, fallo de red antes de recibir respuesta).
            </p>
          )}
        </div>
      )}
    </div>
  );
}

import { DEBUG_REFERENCE_UI } from '../config/uiConfig';
import { getGroundingModeBadge, isSafeExternalUrl } from '../utils/officialDocsConfig';

const CHIP_BASE = 'rounded-[var(--radius-chip)] border px-2 py-0.5 text-[10px] font-semibold';

function getToneClass(tone) {
  if (tone === 'info') return 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]';
  if (tone === 'warning') return 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]';
  return 'border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-secondary)]';
}

function GroundingSourceItem({ source }) {
  const safeHref = isSafeExternalUrl(source?.url);
  const label = source?.title || source?.url || 'Fuente';
  const badgeTone = source?.isOfficial ? 'info' : 'warning';
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs">
      {safeHref ? (
        <a href={source.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate font-medium text-[var(--text-primary)] underline decoration-[var(--border-subtle)] underline-offset-2 hover:text-[var(--status-info)]">{label}</a>
      ) : (
        <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]">{label}</span>
      )}
      <div className="flex shrink-0 items-center gap-1.5">
        <span className={`rounded-[var(--radius-chip)] border px-1.5 py-0.5 text-[10px] font-medium ${getToneClass(badgeTone)}`}>{source?.isOfficial ? 'Oficial' : 'Externa'}</span>
        {source?.docVersion && <span className="rounded-[var(--radius-chip)] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">v{source.docVersion}</span>}
      </div>
    </li>
  );
}

function GroundingContent({ grounding }) {
  const badge = getGroundingModeBadge(grounding.mode);
  const sources = Array.isArray(grounding.sources) ? grounding.sources : [];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">Grounding</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`${CHIP_BASE} ${getToneClass(badge.tone)}`}>{badge.label}</span>
          <span className="rounded-[var(--radius-chip)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">Versión: {grounding.preferredVersion || 'auto'}</span>
        </div>
      </div>
      {sources.length > 0 ? (
        <ul className="space-y-1.5">
          {sources.map((source, idx) => <GroundingSourceItem key={`${source?.url || source?.title || 'src'}-${idx}`} source={source} />)}
        </ul>
      ) : (
        <p className="text-xs text-[var(--text-secondary)]">Sin fuentes web consultadas.</p>
      )}
    </div>
  );
}

function DebugReferenceTraceRow({ debugReference, withBorder }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 ${withBorder ? 'border-t border-[var(--border-subtle)] pt-2' : ''}`}>
      <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">{DEBUG_REFERENCE_UI.traceTitle}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {debugReference.hasUrls && <span className={`${CHIP_BASE} ${getToneClass('info')}`}>{DEBUG_REFERENCE_UI.traceUrlTag}</span>}
        {debugReference.hasDesignerText && <span className={`${CHIP_BASE} ${getToneClass('info')}`}>{DEBUG_REFERENCE_UI.traceDesignerTag}</span>}
        <span className={`${CHIP_BASE} border-[var(--border-subtle)] bg-[var(--bg-input)] font-mono text-[var(--text-secondary)]`}>{Number(debugReference.extractedChars) || 0} chars</span>
      </div>
    </div>
  );
}

export default function GroundingTraceSection({ grounding, debugReference }) {
  const hasDebugRef = Boolean(debugReference?.provided);
  if (!grounding && !hasDebugRef) return null;
  return (
    <div className="space-y-2 rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5">
      {grounding && <GroundingContent grounding={grounding} />}
      {hasDebugRef && <DebugReferenceTraceRow debugReference={debugReference} withBorder={Boolean(grounding)} />}
    </div>
  );
}

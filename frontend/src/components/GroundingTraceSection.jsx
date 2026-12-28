import { getGroundingModeBadge, isSafeExternalUrl } from '../utils/officialDocsConfig';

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
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="min-w-0 flex-1 truncate font-medium text-[var(--text-primary)] underline decoration-[var(--border-subtle)] underline-offset-2 hover:text-[var(--status-info)]"
        >
          {label}
        </a>
      ) : (
        <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]">{label}</span>
      )}
      <div className="flex shrink-0 items-center gap-1.5">
        <span className={`rounded-[var(--radius-chip)] border px-1.5 py-0.5 text-[10px] font-medium ${getToneClass(badgeTone)}`}>
          {source?.isOfficial ? 'Oficial' : 'Externa'}
        </span>
        {source?.docVersion && (
          <span className="rounded-[var(--radius-chip)] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            v{source.docVersion}
          </span>
        )}
      </div>
    </li>
  );
}

export default function GroundingTraceSection({ grounding }) {
  if (!grounding) return null;
  const badge = getGroundingModeBadge(grounding.mode);
  const sources = Array.isArray(grounding.sources) ? grounding.sources : [];

  return (
    <div className="space-y-2 rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">Grounding</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`rounded-[var(--radius-chip)] border px-2 py-0.5 text-[10px] font-semibold ${getToneClass(badge.tone)}`}>
            {badge.label}
          </span>
          <span className="rounded-[var(--radius-chip)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            Versión: {grounding.preferredVersion || 'auto'}
          </span>
        </div>
      </div>
      {sources.length > 0 ? (
        <ul className="space-y-1.5">
          {sources.map((source, idx) => (
            <GroundingSourceItem key={`${source?.url || source?.title || 'src'}-${idx}`} source={source} />
          ))}
        </ul>
      ) : (
        <p className="text-xs text-[var(--text-secondary)]">Sin fuentes web consultadas.</p>
      )}
    </div>
  );
}

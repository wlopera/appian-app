const FIELD_CLASS =
  'theme-transition w-full rounded-[var(--radius-input)] border border-[var(--border-input)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]';
const RESTORE_BTN_CLASS =
  'theme-transition cursor-pointer rounded-[var(--radius-btn-secondary)] border border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]';

function CheckboxRow({ label, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-primary)]">
      <input
        type="checkbox"
        checked={Boolean(checked)}
        onChange={(e) => onChange(e.target.checked)}
        className="h-3.5 w-3.5 cursor-pointer rounded border border-[var(--border-input)] accent-[var(--status-info)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
      />
      <span>{label}</span>
    </label>
  );
}

export default function OfficialDocsConfigSection({ officialDocs, onChange, onRestoreDomains }) {
  return (
    <fieldset className="space-y-2.5 rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3">
      <legend className="px-1 text-xs font-semibold text-[var(--text-primary)]">
        Documentación Oficial y Grounding
      </legend>
      <div className="space-y-2">
        <CheckboxRow
          label="Activar grounding en documentación oficial"
          checked={officialDocs.enabled}
          onChange={(v) => onChange('enabled', v)}
        />
        <CheckboxRow
          label="Restringir búsqueda solo a dominios permitidos"
          checked={officialDocs.restrictToAllowedDomains}
          onChange={(v) => onChange('restrictToAllowedDomains', v)}
        />
        <CheckboxRow
          label="Permitir fallback a otras versiones de Appian"
          checked={officialDocs.fallbackToAnyVersion}
          onChange={(v) => onChange('fallbackToAnyVersion', v)}
        />
      </div>
      <label className="block text-sm">
        <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Segmento de ruta de docs</span>
        <input
          type="text"
          value={officialDocs.docPathSegment}
          placeholder="/suite/help/"
          onChange={(e) => onChange('docPathSegment', e.target.value)}
          className={FIELD_CLASS}
        />
      </label>
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="allowed-domains-input" className="text-xs font-medium text-[var(--text-secondary)]">
            Dominios permitidos (uno por línea o separados por coma)
          </label>
          <button type="button" onClick={onRestoreDomains} className={RESTORE_BTN_CLASS}>
            Restaurar por defecto
          </button>
        </div>
        <textarea
          id="allowed-domains-input"
          rows={3}
          value={officialDocs.allowedDomainsText}
          placeholder={'https://docs.appian.com\nhttps://community.appian.com'}
          onChange={(e) => onChange('allowedDomainsText', e.target.value)}
          className={`${FIELD_CLASS} resize-y font-mono`}
        />
      </div>
    </fieldset>
  );
}

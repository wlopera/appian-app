import { useEffect, useMemo } from 'react';

export default function ImagePreview({ file, onRemove }) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);

  useEffect(() => {
    if (!url) return undefined;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  if (!url) return null;

  return (
    <div className="theme-transition relative mt-3 inline-block w-fit rounded-[var(--radius-input)] border border-[var(--border-input)] bg-[var(--bg-input)] p-1.5">
      <img src={url} alt="Vista previa" className="max-h-36 rounded-lg object-contain" />
      <button
        type="button"
        onClick={onRemove}
        aria-label="Quitar imagen"
        title="Quitar imagen"
        className="theme-transition absolute -right-2 -top-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[var(--status-error)] text-xs font-bold text-[var(--text-on-primary)] shadow-[var(--shadow-card)] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
      >
        ×
      </button>
    </div>
  );
}

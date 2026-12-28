import { useEffect, useState } from 'react';
import { formatImageSize, loadImagePreview } from '../utils/imagePreview';

function PreviewBody({ fileName, isCurrent, url, failed, onImageError }) {
  if (isCurrent && failed) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2 text-xs text-[var(--status-error)]"
      >
        No se pudo mostrar la vista previa de la imagen.
      </div>
    );
  }
  if (!isCurrent || !url) {
    return (
      <div className="flex h-24 w-48 max-w-full items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] text-xs text-[var(--text-secondary)]">
        Cargando vista previa…
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={`Vista previa de ${fileName}`}
      onError={onImageError}
      className="block max-h-48 w-auto max-w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] object-contain"
    />
  );
}

export default function ImagePreview({ file, onRemove }) {
  const [preview, setPreview] = useState({ file: null, url: '', failed: false });
  useEffect(() => loadImagePreview(file, {
    onLoad: (url) => setPreview({ file, url, failed: false }),
    onError: () => setPreview({ file, url: '', failed: true }),
  }), [file]);

  if (!file) return null;
  const isCurrent = preview.file === file;
  const fileName = file.name || 'imagen';
  const markError = () => setPreview({ file, url: '', failed: true });

  return (
    <div className="theme-transition relative mt-3 w-full max-w-full rounded-[var(--radius-input)] border border-[var(--border-input)] bg-[var(--bg-input)] p-2.5 sm:w-fit sm:max-w-full">
      <PreviewBody fileName={fileName} isCurrent={isCurrent} url={preview.url} failed={preview.failed} onImageError={markError} />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
        <span className="max-w-52 truncate font-medium text-[var(--text-primary)]" title={fileName}>{fileName}</span>
        <span>{formatImageSize(file.size)} · Lista para IA</span>
      </div>
      <button type="button" onClick={onRemove} aria-label="Quitar imagen" title="Quitar imagen"
        className="theme-transition absolute -right-2 -top-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[var(--status-error)] text-xs font-bold text-[var(--text-on-primary)] shadow-[var(--shadow-card)] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
        ×
      </button>
    </div>
  );
}

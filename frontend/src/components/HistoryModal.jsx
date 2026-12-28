import { useEffect, useState } from 'react';
import { HISTORY_UI } from '../config/uiConfig';
import { formatImageSize } from '../utils/imagePreview';
import HistoryTurnCard from './HistoryTurnCard';
import { CloseIcon, HistoryIcon } from './UiIcons';

function EmptyHistoryState() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-secondary)]">
        <HistoryIcon className="h-6 w-6" />
      </span>
      <p className="text-sm font-semibold text-[var(--text-primary)]">{HISTORY_UI.emptyTitle}</p>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">{HISTORY_UI.emptySubtitle}</p>
    </div>
  );
}

function HistoryModalHeader({ count, onClear, onClose }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
      <div className="flex items-center gap-2.5">
        <HistoryIcon className="h-4 w-4 text-[var(--text-secondary)]" />
        <h2 id="history-modal-title" className="text-base font-semibold text-[var(--text-primary)]">
          {HISTORY_UI.modalTitle}
        </h2>
        <span className="rounded-[var(--radius-chip)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
          {count} {count === 1 ? 'turno' : 'turnos'}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClear}
          disabled={count === 0}
          className="theme-transition cursor-pointer rounded-[var(--radius-btn-secondary)] border border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {HISTORY_UI.clearLabel}
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar historial"
          className="theme-transition flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-btn-secondary)] text-[var(--text-secondary)] hover:bg-[var(--bg-btn-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function ImageLightbox({ image, onClose }) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--bg-modal-backdrop)] p-4 backdrop-blur-sm"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={image.name || 'Vista ampliada de imagen'}
        className="theme-transition flex max-h-[90vh] max-w-4xl flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-card)] bg-[var(--bg-card)] shadow-[var(--shadow-popover)]"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-4 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{image.name || 'imagen'}</p>
            <p className="text-[11px] text-[var(--text-secondary)]">{formatImageSize(image.sizeBytes)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vista ampliada"
            className="theme-transition flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-btn-secondary)] text-[var(--text-secondary)] hover:bg-[var(--bg-btn-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="flex items-center justify-center overflow-auto bg-[var(--bg-input)] p-4">
          <img src={image.url} alt={image.name || 'Imagen adjunta'} className="max-h-[75vh] max-w-full rounded-lg object-contain" />
        </div>
      </div>
    </div>
  );
}

function HistoryModalDialog({ onClose, turns, onClearHistory }) {
  const [lightboxImage, setLightboxImage] = useState(null);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (lightboxImage) setLightboxImage(null);
      else onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [lightboxImage, onClose]);

  const handleClear = () => {
    setLightboxImage(null);
    onClearHistory?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-modal-backdrop)] p-4 backdrop-blur-sm"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-modal-title"
        className={`theme-transition flex w-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-card)] bg-[var(--bg-card)] shadow-[var(--shadow-popover)] ${HISTORY_UI.modalMaxWidthClass} ${HISTORY_UI.modalMaxHeightClass}`}
      >
        <HistoryModalHeader count={turns.length} onClear={handleClear} onClose={onClose} />
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {turns.length === 0 ? (
            <EmptyHistoryState />
          ) : (
            turns.map((turn) => (
              <HistoryTurnCard key={turn.id} turn={turn} onOpenImage={setLightboxImage} />
            ))
          )}
        </div>
      </div>
      {lightboxImage && <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />}
    </div>
  );
}

export default function HistoryModal({ open, onClose, turns = [], onClearHistory }) {
  if (!open) return null;
  return <HistoryModalDialog onClose={onClose} turns={turns} onClearHistory={onClearHistory} />;
}

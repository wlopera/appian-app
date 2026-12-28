import { useEffect, useRef, useState } from 'react';
import { ChevronIcon, CloseIcon, TerminalIcon } from './UiIcons';

const LEVEL_STYLES = {
  ERROR: 'text-[var(--status-error)]',
  WARN: 'text-[var(--status-warning)]',
  INFO: 'text-[var(--status-idle)]',
};

const ACTION_BTN =
  'theme-transition cursor-pointer rounded-[var(--radius-btn-secondary)] px-2 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-btn-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]';

function useDismissable(isOpen, containerRef, onClose) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) onClose();
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, containerRef, onClose]);
}

function LogRow({ log }) {
  const levelClass = LEVEL_STYLES[log.level] || 'text-[var(--status-info)]';
  return (
    <div className="flex items-start gap-2 border-b border-[var(--border-subtle)] pb-1.5 last:border-b-0">
      <span className="shrink-0 text-[var(--text-secondary)]">{log.timestamp}</span>
      <span className={`shrink-0 font-semibold ${levelClass}`}>[{log.source}]</span>
      <div className="min-w-0 flex-1 break-words">
        <span className="text-[var(--text-primary)]">{log.message}</span>
        {log.detail && <span className="text-[var(--text-secondary)]"> — {log.detail}</span>}
      </div>
    </div>
  );
}

function LogPanelHeader({ count, eventLabel, onRefresh, onClear, onClose }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-2.5 text-xs">
      <div className="flex min-w-0 items-center gap-2">
        <TerminalIcon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
        <span className="font-semibold text-[var(--text-primary)]">Trazas</span>
        <span className="truncate text-[var(--text-secondary)]">({count} {eventLabel})</span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button type="button" onClick={onRefresh} className={ACTION_BTN}>Actualizar</button>
        <button type="button" onClick={onClear} className={`${ACTION_BTN} text-[var(--status-error)] hover:text-[var(--status-error)]`}>Limpiar</button>
        <button type="button" onClick={onClose} aria-label="Cerrar trazas" title="Cerrar trazas" className={ACTION_BTN}>
          <CloseIcon className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function LogPanel({ logs, eventLabel, panelRef, onRefresh, onClear, onClose }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Consola de trazas"
      className="theme-transition fixed inset-0 z-40 flex items-end bg-[var(--bg-drawer-backdrop)]"
    >
      <div
        ref={panelRef}
        className="theme-transition flex max-h-[min(20rem,65vh)] w-full flex-col overflow-hidden border-t border-[var(--border-drawer)] bg-[var(--bg-card)] shadow-[var(--shadow-popover)]"
      >
        <LogPanelHeader count={logs.length} eventLabel={eventLabel} onRefresh={onRefresh} onClear={onClear} onClose={onClose} />
        <div className="theme-transition log-drawer-body space-y-1.5 overflow-y-auto px-4 py-2.5 font-mono text-xs">
          {logs.length === 0 ? (
            <p className="py-2 text-[var(--text-secondary)]">Sin trazas registradas.</p>
          ) : (
            logs.map((log) => <LogRow key={log.id} log={log} />)
          )}
        </div>
      </div>
    </div>
  );
}

export default function LogDrawer({ logs, onClear, onRefresh }) {
  const [isOpen, setIsOpen] = useState(false);
  const panelRef = useRef(null);
  const eventLabel = logs.length === 1 ? 'evento' : 'eventos';

  useDismissable(isOpen, panelRef, () => setIsOpen(false));

  if (isOpen) {
    return (
      <LogPanel
        logs={logs} eventLabel={eventLabel} panelRef={panelRef}
        onRefresh={onRefresh} onClear={onClear} onClose={() => setIsOpen(false)}
      />
    );
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-40">
      <button
        type="button" onClick={() => setIsOpen(true)} aria-expanded={false}
        aria-label={`Maximizar trazas (${logs.length} ${eventLabel})`} title="Maximizar trazas"
        className="theme-transition flex w-full cursor-pointer items-center justify-between gap-3 border-t border-[var(--border-drawer)] bg-[var(--bg-card)] px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] shadow-[var(--shadow-popover)] hover:bg-[var(--bg-btn-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--focus-ring)]"
      >
        <span className="flex min-w-0 items-center gap-2">
          <TerminalIcon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
          <span className="font-semibold text-[var(--text-primary)]">Trazas</span>
          <span className="truncate text-[var(--text-secondary)]">({logs.length} {eventLabel})</span>
        </span>
        <ChevronIcon className="h-4 w-4 shrink-0 rotate-180 text-[var(--text-secondary)] transition-transform" />
      </button>
    </div>
  );
}

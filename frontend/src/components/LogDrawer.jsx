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

function LogPanel({ logs, panelRef, onRefresh, onClear, onClose }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Consola de trazas"
      className="theme-transition fixed inset-0 z-40 flex items-end justify-center bg-[var(--bg-drawer-backdrop)] p-4"
    >
      <div
        ref={panelRef}
        className="theme-transition flex max-h-80 w-[min(80rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-drawer)] bg-[var(--bg-card)] shadow-[var(--shadow-popover)]"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <TerminalIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <span className="font-semibold text-[var(--text-primary)]">Trazas</span>
            <span className="rounded-[var(--radius-chip)] bg-[var(--bg-btn-secondary)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
              {logs.length}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={onRefresh} className={ACTION_BTN}>Actualizar</button>
            <button type="button" onClick={onClear} className={`${ACTION_BTN} text-[var(--status-error)] hover:text-[var(--status-error)]`}>Limpiar</button>
            <button type="button" onClick={onClose} aria-label="Cerrar trazas" className={ACTION_BTN}>
              <CloseIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="theme-transition log-drawer-body space-y-1.5 overflow-y-auto px-3.5 py-2.5 font-mono text-xs">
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
        logs={logs}
        panelRef={panelRef}
        onRefresh={onRefresh}
        onClear={onClear}
        onClose={() => setIsOpen(false)}
      />
    );
  }

  return (
    <div className="fixed bottom-4 left-4 z-40">
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-expanded={false}
        className="theme-transition inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-btn-secondary)] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] shadow-[var(--shadow-card)] hover:bg-[var(--bg-btn-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
      >
        <TerminalIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
        <span>Trazas ({logs.length} {eventLabel})</span>
        <ChevronIcon className="h-3.5 w-3.5 rotate-180 text-[var(--text-secondary)] transition-transform" />
      </button>
    </div>
  );
}

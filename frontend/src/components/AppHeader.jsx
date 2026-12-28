import { STATUS } from '../config/uiConfig';
import { CodeDocIcon, MoonIcon, SettingsIcon, SunIcon } from './UiIcons';

function getStatusDotStyle(status) {
  if (status === STATUS.loading) return { backgroundColor: 'var(--status-loading)' };
  if (status === STATUS.rateLimited) return { backgroundColor: 'var(--status-warning)' };
  return { backgroundColor: 'var(--status-idle)' };
}

export default function AppHeader({ rateLimit, status, isDark, onToggleTheme, onOpenSettings }) {
  const nextThemeLabel = isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';

  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)]">
          <CodeDocIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Appian SAIL Assistant
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Generación de código SAIL y diagnóstico por texto, .txt o imagen
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="theme-transition inline-flex items-center gap-2 rounded-full border border-[var(--border-card)] bg-[var(--bg-btn-secondary)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-[var(--shadow-card)]">
          <span
            className={`h-2 w-2 rounded-full ${status === STATUS.loading ? 'animate-pulse' : ''}`}
            style={getStatusDotStyle(status)}
          />
          <span>{rateLimit.remaining}/{rateLimit.limit} peticiones</span>
          <span className="text-[var(--text-secondary)]">· {status}</span>
        </span>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={nextThemeLabel}
          aria-pressed={!isDark}
          title={nextThemeLabel}
          className="theme-transition inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-btn-secondary)] border border-[var(--border-card)] bg-[var(--bg-btn-secondary)] text-[var(--text-primary)] shadow-[var(--shadow-card)] hover:bg-[var(--bg-btn-secondary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        >
          {isDark ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="theme-transition inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-btn-secondary)] border border-[var(--border-card)] bg-[var(--bg-btn-secondary)] px-3.5 text-xs font-medium text-[var(--text-primary)] shadow-[var(--shadow-card)] hover:bg-[var(--bg-btn-secondary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        >
          <SettingsIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          <span>Ajustes</span>
        </button>
      </div>
    </header>
  );
}

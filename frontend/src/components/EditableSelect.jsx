import { useState } from 'react';
import { ChevronIcon } from './UiIcons';

export default function EditableSelect({ label, value, options, placeholder, onChange }) {
  const [open, setOpen] = useState(false);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div className="relative text-sm">
      <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">{label}</label>
      <div className="relative flex items-center">
        <input
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={handleKeyDown}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="theme-transition w-full rounded-[var(--radius-input)] border border-[var(--border-input)] bg-[var(--bg-input)] px-3 py-2 pr-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
        />
        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); setOpen((prev) => !prev); }}
          aria-label={`Desplegar opciones de ${label}`}
          className="theme-transition absolute right-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          tabIndex={-1}
        >
          <ChevronIcon className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {open && (
        <ul className="theme-transition absolute z-20 mt-1 max-h-40 w-full overflow-auto rounded-[var(--radius-input)] border border-[var(--border-subtle)] bg-[var(--bg-card)] py-1 shadow-[var(--shadow-popover)]">
          {options.map((opt) => (
            <li
              key={opt}
              onMouseDown={() => { onChange(opt); setOpen(false); }}
              className={`cursor-pointer px-3 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)] ${opt === value ? 'bg-[var(--bg-btn-secondary)] font-medium' : ''}`}
            >
              {opt}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

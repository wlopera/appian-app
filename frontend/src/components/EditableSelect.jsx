import { useState } from 'react';

export default function EditableSelect({ label, value, options, placeholder, onChange }) {
    const [open, setOpen] = useState(false);

    return (
        <div className="relative text-sm">
            <label className="mb-1 block text-slate-300">{label}</label>
            <div className="relative flex items-center">
                <input
                    type="text"
                    value={value}
                    onFocus={() => setOpen(true)}
                    onBlur={() => setTimeout(() => setOpen(false), 150)}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 pr-8 text-slate-100"
                />
                <button
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); setOpen((prev) => !prev); }}
                    className="absolute right-2 text-xs text-slate-400 hover:text-slate-200"
                    tabIndex={-1}
                >
                    ▼
                </button>
            </div>
            {open && (
                <ul className="absolute z-20 mt-1 max-h-40 w-full overflow-auto rounded-lg border border-slate-600 bg-slate-800 py-1 shadow-xl">
                    {options.map((opt) => (
                        <li
                            key={opt}
                            onMouseDown={() => { onChange(opt); setOpen(false); }}
                            className="cursor-pointer px-3 py-1.5 text-slate-200 hover:bg-sky-600 hover:text-white"
                        >
                            {opt}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

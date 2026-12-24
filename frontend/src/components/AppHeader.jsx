export default function AppHeader({ rateLimit, status, onOpenSettings }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold text-sky-300">Appian SAIL Assistant</h1>
        <p className="text-xs text-slate-400">Generación de código SAIL y diagnóstico por texto, .txt o imagen</p>
      </div>
      <div className="flex items-center gap-3">
        <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300">
          {rateLimit.remaining}/{rateLimit.limit} peticiones · {status}
        </span>
        <button type="button" onClick={onOpenSettings} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800">Ajustes</button>
      </div>
    </header>
  );
}

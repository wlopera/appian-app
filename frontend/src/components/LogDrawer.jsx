import { useState } from 'react';

const LEVEL_STYLES = {
    ERROR: 'text-rose-400',
    WARN: 'text-amber-300',
    INFO: 'text-emerald-400',
};

export default function LogDrawer({ logs, onClear, onRefresh }) {
    const [isMaximized, setIsMaximized] = useState(false);

    return (
        <div className={`fixed inset-x-0 bottom-0 z-40 border-t border-slate-700 bg-slate-950/95 shadow-2xl backdrop-blur transition-all ${isMaximized ? 'h-80' : 'h-9'}`}>
            <div className="flex h-9 items-center justify-between border-b border-slate-800 px-4 text-xs">
                <div className="flex items-center gap-3 overflow-hidden">
                    <span className="shrink-0 font-semibold tracking-wide text-slate-300">CONSOLA DE TRAZAS</span>
                    <span className="shrink-0 rounded bg-slate-800 px-2 py-0.5 text-slate-400">{logs.length} eventos</span>
                    {logs[0] && !isMaximized && (
                        <span className={`truncate font-mono ${LEVEL_STYLES[logs[0].level] || 'text-slate-300'}`}>
                            [{logs[0].source}] {logs[0].message}
                        </span>
                    )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                    <button type="button" onClick={onRefresh} className="rounded px-2 py-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200">
                        Actualizar
                    </button>
                    <button type="button" onClick={onClear} className="rounded px-2 py-0.5 text-rose-400 hover:bg-slate-800">
                        Clear
                    </button>
                    <button type="button" onClick={() => setIsMaximized((prev) => !prev)} className="rounded px-2 py-0.5 text-slate-300 hover:bg-slate-800">
                        {isMaximized ? 'Minimizar' : 'Maximizar'}
                    </button>
                </div>
            </div>

            {isMaximized && (
                <div className="h-[calc(100%-2.25rem)] overflow-y-auto px-4 py-2 font-mono text-xs space-y-1">
                    {logs.length === 0 ? (
                        <p className="text-slate-500">Sin trazas registradas.</p>
                    ) : (
                        logs.map((log) => (
                            <div key={log.id} className="flex items-start gap-2 border-b border-slate-900 pb-1">
                                <span className="shrink-0 text-slate-500">{log.timestamp}</span>
                                <span className={`shrink-0 font-semibold ${LEVEL_STYLES[log.level] || 'text-sky-400'}`}>[{log.source}]</span>
                                <span className="shrink-0 text-slate-200">{log.message}</span>
                                {log.detail && <span className="break-words text-slate-400">— {log.detail}</span>}
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
}

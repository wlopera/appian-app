import CodeEditorBox from './CodeEditorBox';

export default function OutputPanel({ result, media, rateLimit }) {
  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-100">Salida</h2>
        {rateLimit && <span className="text-xs text-slate-400">Cuota: {rateLimit.remaining}/{rateLimit.limit}</span>}
      </div>
      {!result ? (
        <p className="text-sm text-slate-500">Envía una instrucción para generar la explicación y el código SAIL.</p>
      ) : (
        <>
          {result.usedAutoTxt && <span className="mb-2 inline-block rounded bg-amber-500/20 px-2 py-0.5 text-xs text-amber-300">Auto-TXT utilizado</span>}
          <div className="rounded-lg border border-slate-700 bg-slate-800 p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Explicación hablada</span>
              <button type="button" onClick={() => media.toggleSpeech(result.spokenSummary)} disabled={!result.spokenSummary} className="rounded-lg border border-sky-600 px-3 py-1 text-xs text-sky-300 hover:bg-sky-950 disabled:opacity-40">
                {media.isSpeaking ? 'Detener voz' : 'Escuchar'}
              </button>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">{result.spokenSummary}</p>
          </div>
          <CodeEditorBox code={result.codeOutput} />
        </>
      )}
    </section>
  );
}

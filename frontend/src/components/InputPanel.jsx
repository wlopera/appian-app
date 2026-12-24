import { useRef } from 'react';
import { FORM } from '../config/uiConfig';
import { countLines } from '../utils/ttsSanitizer';
import ImagePreview from './ImagePreview';

function AttachmentChip({ name, onRemove }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-slate-600 bg-slate-800 px-3 py-1 text-xs text-slate-200">
      {name}
      <button type="button" onClick={onRemove} className="text-rose-400 hover:text-rose-300" aria-label={`Quitar ${name}`}>×</button>
    </span>
  );
}

export default function InputPanel({
  prompt,
  onPromptChange,
  autoTxtFile,
  onAutoTxtFileChange,
  imageFile,
  onImageFileChange,
  autoTxtLineThreshold,
  isLoading,
  countdown,
  onSubmit,
  onClear,
  media,
}) {
  const textInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const lineCount = countLines(prompt);
  const previewAutoTxt = autoTxtLineThreshold > 0 && lineCount > autoTxtLineThreshold;
  const blocked = isLoading || countdown > 0 || !prompt.trim();

  const handlePaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) onImageFileChange(file);
        break;
      }
    }
  };

  const handleKeyDown = (e) => {
    if (e.ctrlKey && e.key === 'Enter' && !blocked) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-100">Entrada</h2>
        <div className="flex flex-wrap items-center gap-2">
          {countdown > 0 && <span className="text-xs font-medium text-amber-300">Reintenta en {countdown}s</span>}
          <button type="button" onClick={onClear} disabled={isLoading} className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40" title="Limpiar entrada, adjuntos y salida">
            Limpiar
          </button>
          <button type="button" onClick={onSubmit} disabled={blocked} className="rounded-lg bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40" title="Enviar (Ctrl + Enter)">
            {isLoading ? 'Procesando…' : 'Enviar'}
          </button>
        </div>
      </div>
      <textarea
        value={prompt}
        onChange={(e) => onPromptChange(e.target.value)}
        onPaste={handlePaste}
        onKeyDown={handleKeyDown}
        placeholder="Describe el requerimiento SAIL o pega el error (Ctrl + V imagen · Ctrl + Enter enviar)…"
        rows={8}
        className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 font-mono text-sm text-slate-100 placeholder:text-slate-500"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
        <span>{lineCount} líneas{autoTxtLineThreshold > 0 ? ` / umbral ${autoTxtLineThreshold}` : ''}</span>
        <span className="text-slate-500">· Ctrl + V para pegar imagen</span>
        {previewAutoTxt && <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-300">Auto-TXT activo</span>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={media.isListening ? media.stopDictation : media.startDictation} disabled={!media.supported} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800 disabled:opacity-40">
          {media.isListening ? 'Detener dictado' : 'Dictar voz'}
        </button>
        <button type="button" onClick={() => textInputRef.current?.click()} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800">Adjuntar .txt</button>
        <input ref={textInputRef} type="file" accept={FORM.acceptedTextAttachments} className="hidden" onChange={(e) => onAutoTxtFileChange(e.target.files?.[0] || null)} />
        <button type="button" onClick={() => imageInputRef.current?.click()} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800">Adjuntar imagen</button>
        <input ref={imageInputRef} type="file" accept={FORM.acceptedImageAttachments} className="hidden" onChange={(e) => onImageFileChange(e.target.files?.[0] || null)} />
      </div>
      {(autoTxtFile || imageFile) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {autoTxtFile && <AttachmentChip name={autoTxtFile.name} onRemove={() => onAutoTxtFileChange(null)} />}
          {imageFile && <AttachmentChip name={imageFile.name} onRemove={() => onImageFileChange(null)} />}
        </div>
      )}
      {imageFile && <ImagePreview file={imageFile} onRemove={() => onImageFileChange(null)} />}
    </section>
  );
}

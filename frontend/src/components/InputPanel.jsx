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
  autoTxtManual,
  onAutoTxtManualChange,
  autoTxtFile,
  onAutoTxtFileChange,
  imageFile,
  onImageFileChange,
  autoTxtLineThreshold,
  isLoading,
  countdown,
  onSubmit,
  media,
}) {
  const textInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const lineCount = countLines(prompt);
  const previewAutoTxt = autoTxtManual || (autoTxtLineThreshold > 0 && lineCount > autoTxtLineThreshold);
  const blocked = isLoading || countdown > 0 || !prompt.trim();

  const handlePasteImage = async () => {
    const image = await media.readImageFromClipboard();
    if (image) onImageFileChange(image);
  };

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

  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900 p-5">
      <h2 className="mb-3 text-base font-semibold text-slate-100">Entrada</h2>
      <textarea
        value={prompt}
        onChange={(e) => onPromptChange(e.target.value)}
        onPaste={handlePaste}
        placeholder="Describe el requerimiento SAIL o pega el error…"
        rows={8}
        className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 font-mono text-sm text-slate-100 placeholder:text-slate-500"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
        <span>{lineCount} líneas{autoTxtLineThreshold > 0 ? ` / umbral ${autoTxtLineThreshold}` : ''}</span>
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
        <button type="button" onClick={handlePasteImage} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800">Pegar imagen</button>
        <label className="ml-auto flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={autoTxtManual} onChange={(e) => onAutoTxtManualChange(e.target.checked)} />
          Auto-TXT manual
        </label>
      </div>
      {(autoTxtFile || imageFile) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {autoTxtFile && <AttachmentChip name={autoTxtFile.name} onRemove={() => onAutoTxtFileChange(null)} />}
          {imageFile && <AttachmentChip name={imageFile.name} onRemove={() => onImageFileChange(null)} />}
        </div>
      )}
      {imageFile && <ImagePreview file={imageFile} onRemove={() => onImageFileChange(null)} />}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onSubmit} disabled={blocked} className="rounded-lg bg-sky-600 px-5 py-2 text-sm font-semibold hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40">
          {isLoading ? 'Procesando…' : 'Enviar'}
        </button>
        {countdown > 0 && <span className="text-sm font-medium text-amber-300">Límite alcanzado: reintenta en {countdown}s</span>}
      </div>
    </section>
  );
}

import { useEffect, useRef } from 'react';
import { FORM } from '../config/uiConfig';
import { countLines } from '../utils/ttsSanitizer';
import DebugModeBanner from './DebugModeBanner';
import ImagePreview from './ImagePreview';
import { FileTextIcon, ImageIcon, MicIcon } from './UiIcons';

const SECONDARY_BTN =
  'theme-transition inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-btn-secondary)] border border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-btn-secondary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]';

function AttachmentChip({ name, onRemove }) {
  return (
    <span className="theme-transition inline-flex items-center gap-2 rounded-[var(--radius-chip)] border border-[var(--border-subtle)] bg-[var(--bg-btn-secondary)] px-3 py-1 text-xs text-[var(--text-primary)]">
      <span className="max-w-44 truncate">{name}</span>
      <button type="button" onClick={onRemove} className="cursor-pointer text-[var(--status-error)] hover:opacity-80" aria-label={`Quitar ${name}`}>×</button>
    </span>
  );
}

function getPastedImage(clipboardData) {
  for (const item of clipboardData?.items || []) {
    if (item.type.startsWith('image/')) return item.getAsFile();
  }
  return null;
}

function InputHeader({ countdown, isLoading, isDebug, blocked, onClear, onSubmit, onCancelRequest }) {
  const submitLabel = isLoading ? 'Procesando…' : isDebug ? 'Enviar corrección' : 'Enviar';
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-base font-semibold text-[var(--text-primary)]">Entrada</h2>
      <div className="flex flex-wrap items-center gap-2">
        {countdown > 0 && <span className="text-xs font-medium text-[var(--status-warning)]">Reintenta en {countdown}s</span>}
        <button type="button" onClick={onClear} disabled={isLoading} title="Limpiar entrada, adjuntos y salida"
          className="theme-transition cursor-pointer rounded-[var(--radius-btn-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-btn-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40">
          Limpiar
        </button>
        {isLoading && onCancelRequest && (
          <button type="button" onClick={onCancelRequest} title="Cancelar consulta en curso"
            className="theme-transition cursor-pointer rounded-[var(--radius-btn-secondary)] border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-1.5 text-xs font-medium text-[var(--status-error)] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
            Cancelar
          </button>
        )}
        <button type="button" onClick={onSubmit} disabled={blocked} title="Enviar (Ctrl + Enter)"
          className="theme-transition inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-btn-primary)] bg-[var(--bg-btn-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--text-on-primary)] hover:bg-[var(--bg-btn-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40">
          <span>{submitLabel}</span>
          {!isLoading && <kbd className="rounded bg-[var(--bg-keycap)] px-1.5 py-0.5 font-sans text-[10px] font-medium tracking-tight">Ctrl ↵</kbd>}
        </button>
      </div>
    </div>
  );
}

function InputActions({ media, textInputRef, imageInputRef, onAutoTxtFileChange, onImageFileChange }) {
  const dictateClass = media.isListening
    ? 'theme-transition inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-btn-secondary)] border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-1.5 text-xs font-medium text-[var(--status-error)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]'
    : `${SECONDARY_BTN} disabled:cursor-not-allowed disabled:opacity-40`;

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <button type="button" onClick={media.isListening ? media.stopDictation : media.startDictation} disabled={!media.supported} className={dictateClass}>
        <MicIcon className="h-3.5 w-3.5" />
        <span>{media.isListening ? 'Detener dictado' : 'Dictar voz'}</span>
      </button>
      <button type="button" onClick={() => textInputRef.current?.click()} className={SECONDARY_BTN}>
        <FileTextIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
        <span>Adjuntar .txt</span>
      </button>
      <input ref={textInputRef} type="file" accept={FORM.acceptedTextAttachments} className="hidden" onChange={(e) => { onAutoTxtFileChange(e.target.files?.[0] || null); e.target.value = ''; }} />
      <button type="button" onClick={() => imageInputRef.current?.click()} className={SECONDARY_BTN}>
        <ImageIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
        <span>Adjuntar imagen</span>
      </button>
      <input ref={imageInputRef} type="file" accept={FORM.acceptedImageAttachments} className="hidden" onChange={(e) => { onImageFileChange(e.target.files?.[0] || null); e.target.value = ''; }} />
    </div>
  );
}

export default function InputPanel({
  prompt, onPromptChange, autoTxtFile, onAutoTxtFileChange, imageFile, onImageFileChange,
  autoTxtLineThreshold, isLoading, countdown,
  onSubmit, onCancelRequest, onClear, media, debugContext, onDebugDocReferenceChange, onCancelDebug,
}) {
  const textInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const textareaRef = useRef(null);
  const lineCount = countLines(prompt);
  const previewAutoTxt = autoTxtLineThreshold > 0 && lineCount > autoTxtLineThreshold;
  const blocked = isLoading || countdown > 0 || !prompt.trim();
  const placeholder = debugContext
    ? 'Describe el error de Appian Designer o pega una captura (Ctrl + V imagen · Ctrl + Enter enviar)…'
    : 'Describe el requerimiento SAIL o pega el error (Ctrl + V imagen · Ctrl + Enter enviar)…';
  const debugSessionKey = debugContext ? `${debugContext.iteration}:${debugContext.previousCode}` : '';
  useEffect(() => { if (debugSessionKey) textareaRef.current?.focus(); }, [debugSessionKey]);

  const handlePaste = (e) => {
    const file = getPastedImage(e.clipboardData);
    if (!file) return;
    e.preventDefault();
    onImageFileChange(file);
  };

  const handleKeyDown = (e) => {
    if (e.ctrlKey && e.key === 'Enter' && !blocked) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <section className="theme-transition flex flex-col rounded-[var(--radius-card)] border border-[var(--border-card)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
      <InputHeader countdown={countdown} isLoading={isLoading} isDebug={Boolean(debugContext)} blocked={blocked} onClear={onClear} onSubmit={onSubmit} onCancelRequest={onCancelRequest} />
      <DebugModeBanner debugContext={debugContext} disabled={isLoading} onDocReferenceChange={onDebugDocReferenceChange} onCancel={onCancelDebug} />
      <textarea
        ref={textareaRef}
        value={prompt}
        onChange={(e) => onPromptChange(e.target.value)}
        onPaste={handlePaste}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        rows={9}
        className="theme-transition w-full flex-1 resize-y rounded-[var(--radius-input)] border border-[var(--border-input)] bg-[var(--bg-input)] p-3.5 font-mono text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
      />
      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
        <span>{lineCount} líneas{autoTxtLineThreshold > 0 ? ` / umbral ${autoTxtLineThreshold}` : ''} · Ctrl + V para pegar imagen</span>
        {previewAutoTxt && (
          <span className="rounded-[var(--radius-chip)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--status-warning)]">
            Auto-TXT activo
          </span>
        )}
      </div>
      <InputActions media={media} textInputRef={textInputRef} imageInputRef={imageInputRef} onAutoTxtFileChange={onAutoTxtFileChange} onImageFileChange={onImageFileChange} />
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

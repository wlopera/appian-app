import ConfigModal from './ConfigModal';
import InputPanel from './InputPanel';
import OutputPanel from './OutputPanel';

export default function AppWorkspace({
  notice, config, prompt, onPromptChange, autoTxtManual, onAutoTxtManualChange,
  autoTxtFile, onAutoTxtFileChange, imageFile, onImageFileChange,
  loading, countdown, onSubmit, onClear, media, result, rateLimit,
  modalOpen, onCloseModal, onSavedConfig,
}) {
  const isQuotaNotice = countdown > 0;
  const noticeClass = isQuotaNotice
    ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
    : 'border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error)]';

  return (
    <>
      {notice && (
        <div role={isQuotaNotice ? 'status' : 'alert'} className={`theme-transition rounded-[var(--radius-input)] border px-4 py-2.5 text-sm ${noticeClass}`}>
          {notice}
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <InputPanel
          prompt={prompt}
          onPromptChange={onPromptChange}
          autoTxtManual={autoTxtManual}
          onAutoTxtManualChange={onAutoTxtManualChange}
          autoTxtFile={autoTxtFile}
          onAutoTxtFileChange={onAutoTxtFileChange}
          imageFile={imageFile}
          onImageFileChange={onImageFileChange}
          autoTxtLineThreshold={config?.autoTxtLineThreshold ?? 0}
          isLoading={loading}
          countdown={countdown}
          onSubmit={onSubmit}
          onClear={onClear}
          media={media}
        />
        <OutputPanel
          result={result}
          media={media}
          rateLimit={rateLimit}
          onSelectPrompt={onPromptChange}
        />
      </div>
      {modalOpen && <ConfigModal config={config} onClose={onCloseModal} onSaved={onSavedConfig} />}
    </>
  );
}

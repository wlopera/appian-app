import ConfigModal from './ConfigModal';
import InputPanel from './InputPanel';
import OutputPanel from './OutputPanel';

export default function AppWorkspace({
  notice, config, prompt, onPromptChange, autoTxtManual, onAutoTxtManualChange,
  autoTxtFile, onAutoTxtFileChange, imageFile, onImageFileChange,
  loading, countdown, onSubmit, onClear, media, result, rateLimit,
  modalOpen, onCloseModal, onSavedConfig,
}) {
  return (
    <>
      {notice && (
        <div className="rounded-lg border border-amber-600/50 bg-amber-950/40 px-4 py-2 text-sm text-amber-200">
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
        <OutputPanel result={result} media={media} rateLimit={rateLimit} />
      </div>
      {modalOpen && <ConfigModal config={config} onClose={onCloseModal} onSaved={onSavedConfig} />}
    </>
  );
}

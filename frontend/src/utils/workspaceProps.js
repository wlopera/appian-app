export function buildWorkspaceProps({
  input, ui, debugContext, media, rateLimit, countdown,
  setInputField, setUiField, handleSubmit, handleClearAll, startDebugMode, cancelDebugMode,
}) {
  return {
    notice: ui.message || media.error,
    config: ui.config,
    prompt: input.prompt,
    onPromptChange: (value) => setInputField('prompt', value),
    autoTxtFile: input.autoTxtFile,
    onAutoTxtFileChange: (value) => setInputField('autoTxtFile', value),
    imageFile: input.imageFile,
    onImageFileChange: (value) => setInputField('imageFile', value),
    debugContext,
    onStartDebug: startDebugMode,
    onCancelDebug: cancelDebugMode,
    loading: ui.loading,
    countdown,
    onSubmit: handleSubmit,
    onClear: handleClearAll,
    media,
    result: ui.result,
    meta: ui.meta,
    rateLimit,
    modalOpen: ui.modalOpen,
    onCloseModal: () => setUiField('modalOpen', false),
    onSavedConfig: (value) => setUiField('config', value),
  };
}

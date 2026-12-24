export function buildWorkspaceProps({
  input, ui, media, rateLimit, countdown, setInputField, setUiField, handleSubmit, handleClearAll,
}) {
  return {
    notice: ui.message || media.error,
    config: ui.config,
    prompt: input.prompt,
    onPromptChange: (value) => setInputField('prompt', value),
    autoTxtManual: input.autoTxtManual,
    onAutoTxtManualChange: (value) => setInputField('autoTxtManual', value),
    autoTxtFile: input.autoTxtFile,
    onAutoTxtFileChange: (value) => setInputField('autoTxtFile', value),
    imageFile: input.imageFile,
    onImageFileChange: (value) => setInputField('imageFile', value),
    loading: ui.loading,
    countdown,
    onSubmit: handleSubmit,
    onClear: handleClearAll,
    media,
    result: ui.result,
    rateLimit,
    modalOpen: ui.modalOpen,
    onCloseModal: () => setUiField('modalOpen', false),
    onSavedConfig: (value) => setUiField('config', value),
  };
}

export function formatImageSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const kilobytes = bytes / 1024;
  if (kilobytes >= 1024) return `${(kilobytes / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(kilobytes))} KB`;
}

export function loadImagePreview(
  file,
  { onLoad, onError, createReader = () => new FileReader() } = {},
) {
  if (!file) return () => {};
  let active = true;
  const reader = createReader();
  reader.onload = () => {
    if (!active) return;
    if (typeof reader.result === 'string' && reader.result) onLoad?.(reader.result);
    else onError?.();
  };
  reader.onerror = () => { if (active) onError?.(); };
  try {
    reader.readAsDataURL(file);
  } catch {
    Promise.resolve().then(() => { if (active) onError?.(); });
  }
  return () => { active = false; reader.abort?.(); };
}

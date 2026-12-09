export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = String(total % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${remainder}` : `${minutes}:${remainder}`;
}

/** Native controls and navigation shortcuts must keep their own key behavior. */
export function allowsPlayerShortcut(event) {
  return !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.altKey && !event.isComposing &&
    !event.target?.closest?.('input, textarea, select, button, a[href], summary, [contenteditable]:not([contenteditable="false"]), [role="dialog"]');
}

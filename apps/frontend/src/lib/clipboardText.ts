/** Read clipboard text without throwing. Call this directly from a click handler — do not await anything else first. */

const UNAVAILABLE = 'Couldn’t read the clipboard. Copy the link again, or type it in.';
const EMPTY = 'The clipboard is empty.';

function sanitize(raw: string | null | undefined): string {
  return (raw ?? '').replace(/\u0000/g, '').trim();
}

export function textFromClipboardEvent(event: { clipboardData: DataTransfer | null }): string {
  const data = event.clipboardData;
  if (!data) return '';
  return sanitize(data.getData('text/plain') || data.getData('text'));
}

/**
 * Starts clipboard.readText() on the current call stack so the click's user
 * gesture is still valid. Do not wrap the caller in `async`/`await` before this.
 */
export function readClipboardLink(): Promise<{ text: string } | { error: string }> {
  const readText = navigator.clipboard?.readText;
  if (!readText) {
    return Promise.resolve({ error: UNAVAILABLE });
  }
  return readText
    .call(navigator.clipboard)
    .then((raw) => {
      const text = sanitize(raw);
      return text ? { text } : { error: EMPTY };
    })
    .catch(() => ({ error: UNAVAILABLE }));
}

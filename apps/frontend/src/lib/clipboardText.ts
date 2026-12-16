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

/**
 * Copies text to the clipboard without throwing. Falls back to a hidden text area where the
 * Clipboard API is missing or refused (older phones, pages not in focus).
 */
export function copyTextToClipboard(text: string): Promise<boolean> {
  const fallback = () => {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      area.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  };
  const writeText = navigator.clipboard?.writeText;
  if (!writeText) return Promise.resolve(fallback());
  return writeText.call(navigator.clipboard, text).then(() => true).catch(() => fallback());
}

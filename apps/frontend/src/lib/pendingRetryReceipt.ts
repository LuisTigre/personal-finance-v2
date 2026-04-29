// In-memory hand-off used to reupload a failed receipt by navigating from
// Automation to Transactions with the file already selected.
//
// Uses a short reuse window so React 19 StrictMode's double effect-mount in
// dev does not race-clear the file before the consumer mounts.

let pendingFile: File | null = null;
let lastSetAt = 0;
const REUSE_WINDOW_MS = 2000;

export function setPendingRetryReceipt(file: File): void {
  pendingFile = file;
  lastSetAt = Date.now();
}

export function consumePendingRetryReceipt(): File | null {
  const file = pendingFile;
  if (!file) {
    return null;
  }
  // Keep the file briefly so a duplicate StrictMode mount can read it too;
  // clear it once outside the reuse window.
  if (Date.now() - lastSetAt > REUSE_WINDOW_MS) {
    pendingFile = null;
  }
  return file;
}

export function clearPendingRetryReceipt(): void {
  pendingFile = null;
  lastSetAt = 0;
}

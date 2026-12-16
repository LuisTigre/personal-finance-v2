import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBackgroundReceiptScan } from '../contexts/BackgroundReceiptScanContext';

export default function BackgroundScanToast() {
  const { state, reset, formOpen } = useBackgroundReceiptScan();
  const [dismissed, setDismissed] = useState(false);
  const navigate = useNavigate();

  // Reset dismissal whenever a new scan starts (or filename changes).
  useEffect(() => {
    if (state.status === 'processing') {
      setDismissed(false);
    }
  }, [state.status, state.fileName]);

  // Auto-hide after success/error.
  useEffect(() => {
    if (state.status === 'done' || state.status === 'error') {
      const t = window.setTimeout(() => setDismissed(true), 4000);
      return () => window.clearTimeout(t);
    }
  }, [state.status]);

  // The receipt form shows the same progress and review, and the toast would cover it.
  if (state.status === 'idle' || dismissed || formOpen) {
    return null;
  }

  const isProcessing = state.status === 'processing';
  const isError = state.status === 'error';
  const isDone = state.status === 'done';

  const message = isProcessing
    ? `Processing${state.fileName ? ` · ${state.fileName}` : ''}`
    : isDone
      ? `Ready for review${state.fileName ? ` · ${state.fileName}` : ''}`
      : `Failed${state.error ? ` · ${state.error}` : ''}`;

  const actionLabel = isDone ? 'Review' : 'Open';

  return (
    // On a phone it sits above the bottom navigation instead of over it.
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+60px)] md:bottom-4 right-4 z-[100] max-w-xs">
      <div className={`rounded-full border pl-3 pr-1 py-1 shadow-lg backdrop-blur-md flex items-center gap-2 text-[11px] ${
        isError
          ? 'bg-red-500/15 border-red-500/30 text-red-100'
          : isProcessing
            ? 'bg-[#5b96f1]/15 border-[#5b96f1]/30 text-[#dce8ff]'
            : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-100'
      }`}>
        {isProcessing && (
          <span className="material-symbols-outlined text-[14px] animate-spin">progress_activity</span>
        )}
        <p className="font-semibold flex-1 truncate">{message}</p>
        <button
          type="button"
          onClick={() => navigate('/transactions')}
          className="text-[10px] font-extrabold uppercase tracking-[1px] px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/15 transition-colors"
        >
          {actionLabel}
        </button>
        {!isProcessing && (
          <button
            type="button"
            onClick={() => { setDismissed(true); if (isError) reset(); }}
            className="text-white/60 hover:text-white p-0.5"
            aria-label="Dismiss"
          >
            <span className="material-symbols-outlined text-[14px]">close</span>
          </button>
        )}
      </div>
    </div>
  );
}

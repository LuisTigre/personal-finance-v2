import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBackgroundReceiptScan } from '../contexts/BackgroundReceiptScanContext';

type ToastState = {
  message: string;
  actionLabel?: string;
  navigateTo?: string;
};

export default function BackgroundScanToast() {
  const { subscribeNotifications, state } = useBackgroundReceiptScan();
  const [toast, setToast] = useState<ToastState | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = subscribeNotifications((notification) => {
      setToast(notification);
      window.setTimeout(() => {
        setToast((current) => (current === notification ? null : current));
      }, 6000);
    });
    return unsubscribe;
  }, [subscribeNotifications]);

  if (!toast) {
    return null;
  }

  const isProcessing = state.status === 'processing';
  const isError = state.status === 'error';

  return (
    <div className="fixed bottom-6 right-6 z-[100] max-w-sm">
      <div className={`rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-md flex items-center gap-3 ${
        isError
          ? 'bg-red-500/15 border-red-500/30 text-red-100'
          : isProcessing
            ? 'bg-[#5b96f1]/15 border-[#5b96f1]/30 text-[#dce8ff]'
            : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-100'
      }`}>
        {isProcessing && (
          <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
        )}
        <p className="text-[13px] font-semibold flex-1">{toast.message}</p>
        {toast.actionLabel && (
          <button
            type="button"
            onClick={() => {
              if (toast.navigateTo) {
                navigate(toast.navigateTo);
              }
              setToast(null);
            }}
            className="text-[12px] font-extrabold uppercase tracking-[1px] px-3 py-1 rounded-full bg-white/10 hover:bg-white/15 transition-colors"
          >
            {toast.actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={() => setToast(null)}
          className="text-white/60 hover:text-white"
          aria-label="Dismiss"
        >
          <span className="material-symbols-outlined text-[16px]">close</span>
        </button>
      </div>
    </div>
  );
}

/** The confirmation window that confirmDialog() shows. */
import { useEffect, useState } from 'react';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button, for deleting. Default true. */
  danger?: boolean;
}

export default function ConfirmWindow({ title, message, confirmLabel = 'Delete', cancelLabel = 'Cancel', danger = true, onDone }: ConfirmOptions & { onDone: (ok: boolean) => void }) {
  const [closing, setClosing] = useState(false);
  const finish = (ok: boolean) => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => onDone(ok), 120);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); finish(false); }
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      className={`fixed inset-0 z-[1000] flex items-end md:items-center justify-center bg-black/60 backdrop-blur-[2px] transition-opacity duration-150 ${closing ? 'opacity-0' : 'opacity-100 animate-in fade-in'}`}
      onClick={(e) => { if (e.target === e.currentTarget) finish(false); }}
    >
      <div className="w-full md:w-[400px] bg-[#161b22] border border-white/10 rounded-t-3xl md:rounded-2xl px-5 pt-3 md:pt-6 pb-[max(env(safe-area-inset-bottom),20px)] md:pb-5 shadow-2xl animate-in slide-in-from-bottom-10 md:slide-in-from-bottom-0 md:zoom-in-95 duration-200 font-manrope">
        <div className="md:hidden mx-auto mb-4 h-1 w-10 rounded-full bg-white/15" />
        <div className="flex items-start gap-3">
          {danger && (
            <span className="w-10 h-10 shrink-0 rounded-full bg-red-500/10 text-red-400 flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px] leading-none">delete</span>
            </span>
          )}
          <div className="min-w-0 pt-0.5">
            <h2 className="text-[16px] font-bold text-[#e6edf3] leading-snug break-words">{title}</h2>
            {message && <p className="mt-1.5 text-[13px] leading-relaxed text-[#8b949e]">{message}</p>}
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => finish(false)}
            className="h-11 rounded-xl bg-[#21262d] hover:bg-[#30363d] text-[14px] font-semibold text-[#e6edf3] transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => finish(true)}
            className={`h-11 rounded-xl text-[14px] font-bold text-white transition-colors ${danger ? 'bg-[#da3633] hover:bg-[#e5534b]' : 'bg-[#5b96f1] hover:bg-[#6da2f3]'}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

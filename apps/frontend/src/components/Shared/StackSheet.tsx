/**
 * Bottom sheet that can stack: a goal opens in a sheet, a transaction in that
 * goal opens in a second sheet on top, and closing it goes back to the first.
 * `level` raises each sheet above the one under it (0 = first sheet).
 * Rendered into <body> so a page's overflow or layout never clips it.
 */
import RoundAction from './RoundAction';
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { sheetZ } from './sheetStack';

/** Locks page scroll while at least one sheet is open. */
let openSheets = 0;
function useScrollLock() {
  useEffect(() => {
    openSheets += 1;
    document.body.style.overflow = 'hidden';
    return () => {
      openSheets -= 1;
      if (openSheets === 0) document.body.style.overflow = '';
    };
  }, []);
}

interface StackSheetProps {
  level?: number;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Emoji or icon shown before the title. */
  leading?: ReactNode;
  /** Buttons shown before the close button. */
  actions?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

export default function StackSheet({ level = 0, title, subtitle, leading, actions, onClose, children }: StackSheetProps) {
  useScrollLock();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 flex items-end bg-dark-neutral-overlay animate-in fade-in duration-200"
      style={{ zIndex: sheetZ(level) }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[480px] mx-auto flex flex-col bg-dark-neutral-surface border-t border-dark-neutral-border rounded-t-[20px] shadow-[0_-24px_60px_rgba(0,0,0,0.6)] animate-in slide-in-from-bottom-10 duration-300 font-manrope text-white"
        // Each sheet up the stack is a little shorter, so the one below still shows behind it.
        style={{ maxHeight: `${Math.max(70, 92 - level * 4)}dvh` }}
      >
        <div className="w-9 h-1 rounded-full bg-white/15 mx-auto mt-2.5 shrink-0" />
        <div className="flex items-center gap-3 px-4 pt-3 pb-3 shrink-0">
          {leading && <div className="text-[26px] leading-none shrink-0">{leading}</div>}
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-bold leading-tight truncate">{title}</h2>
            {subtitle && <p className="text-[11px] text-[#7d8590] mt-0.5 truncate">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {actions}
            <RoundAction label="Close" onClick={onClose}>
              <span className="material-symbols-outlined text-[16px] leading-none">close</span>
            </RoundAction>
          </div>
        </div>
        <div className="h-px bg-white/[0.06] mx-4 shrink-0" />
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-[max(env(safe-area-inset-bottom),20px)]">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Round icon button for a sheet header (edit, delete…). */
export function SheetAction(props: { label: string; onClick: () => void; danger?: boolean; active?: boolean; children: ReactNode }) {
  return <RoundAction {...props} />;
}

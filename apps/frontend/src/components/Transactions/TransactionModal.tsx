import { useState } from 'react';
import type { ReactNode } from 'react';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  size?: 'default' | 'wide';
  mobileMode?: 'center' | 'sheet';
  children: ReactNode;
}

export default function TransactionModal({
  isOpen,
  onClose,
  title,
  size = 'default',
  mobileMode = 'center',
  children,
}: TransactionModalProps) {
  if (!isOpen) return null;

  const isSheet = mobileMode === 'sheet';

  const containerClassName =
    size === 'wide'
      ? isSheet
        ? 'w-full max-w-none md:max-w-[980px] bg-dark-neutral-surface border-t border-dark-neutral-border md:border md:border-dark-neutral-border rounded-t-2xl md:rounded-[28px] p-4 sm:p-6 md:p-8 shadow-3xl relative overflow-hidden group max-h-[72vh] md:max-h-[92vh] overflow-y-auto no-scrollbar'
        : 'w-full max-w-[980px] bg-dark-neutral-surface border border-dark-neutral-border rounded-[24px] md:rounded-[28px] p-4 sm:p-6 md:p-8 shadow-3xl relative overflow-hidden group max-h-[75vh] md:max-h-[92vh] overflow-y-auto no-scrollbar'
      : isSheet
        ? 'w-full max-w-none md:max-w-[480px] bg-dark-neutral-surface border-t border-dark-neutral-border md:border md:border-dark-neutral-border rounded-t-2xl md:rounded-[32px] p-4 sm:p-6 md:p-8 shadow-3xl relative overflow-hidden group max-h-[72vh] md:max-h-[92vh] overflow-y-auto no-scrollbar'
        : 'w-full max-w-[480px] bg-dark-neutral-surface border border-dark-neutral-border rounded-[24px] md:rounded-[32px] p-4 sm:p-6 md:p-8 shadow-3xl relative overflow-hidden group max-h-[72vh] md:max-h-[92vh] overflow-y-auto no-scrollbar';

  const overlayClassName = isSheet
    ? 'fixed inset-0 z-[100] bg-dark-neutral-overlay flex items-end md:items-center justify-center p-0 md:p-8 animate-in fade-in zoom-in-95 duration-300'
    : 'fixed inset-0 z-[100] bg-dark-neutral-overlay flex items-center justify-center p-2 sm:p-4 md:p-8 animate-in fade-in zoom-in-95 duration-300';

  return (
    <div className={overlayClassName}>
      <div className={containerClassName}>
        {/* Decorative Background Gradient */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-dark-neutral-glow blur-[80px] rounded-full pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-dark-neutral-glow blur-[80px] rounded-full pointer-events-none" />

        <div className="relative z-10">
          <div className="flex justify-between items-start mb-4 md:mb-8">
            <div className="space-y-1">
              <h2 className="text-[20px] md:text-[24px] font-extrabold text-white tracking-tighter">{title}</h2>
            </div>
            <button 
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/5 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}

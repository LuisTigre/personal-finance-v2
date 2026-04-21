import { useState } from 'react';
import type { ReactNode } from 'react';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export default function TransactionModal({ isOpen, onClose, title, children }: TransactionModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-[#010810]/80 backdrop-blur-xl flex items-center justify-center p-8 animate-in fade-in zoom-in-95 duration-300">
      <div className="w-full max-w-[480px] bg-[#0d1b32] border border-white/10 rounded-[32px] p-8 shadow-3xl relative overflow-hidden group">
        {/* Decorative Background Gradient */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-[#5b96f1]/10 blur-[80px] rounded-full pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-[#5b96f1]/5 blur-[80px] rounded-full pointer-events-none" />

        <div className="relative z-10">
          <div className="flex justify-between items-start mb-8">
            <div className="space-y-1">
              <h2 className="text-[24px] font-extrabold text-white tracking-tighter">{title}</h2>
            </div>
            <button 
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all"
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

/**
 * VixuzSaveButton — primary action button used inside sheets (e.g. merchant editor).
 *
 * Design rules (design_rules.md §8):
 *   width: 100%, padding: 14px
 *   background: rgba(91,150,241,0.15)
 *   border: 1px solid rgba(91,150,241,0.3)
 *   border-radius: 12px
 *   color: #5b96f1, font-weight: 800, letter-spacing: 1px
 */

import type { ButtonHTMLAttributes } from 'react';

interface VixuzSaveButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
}

export default function VixuzSaveButton({ label = 'SAVE', className = '', ...props }: VixuzSaveButtonProps) {
  return (
    <button
      type="button"
      className={`w-full py-[14px] rounded-xl font-manrope font-extrabold text-[#5b96f1] tracking-[1px] text-sm
        bg-[rgba(91,150,241,0.15)] border border-[rgba(91,150,241,0.3)]
        hover:bg-[rgba(91,150,241,0.22)] hover:border-[rgba(91,150,241,0.5)]
        active:scale-[0.98] transition-all disabled:opacity-40 disabled:pointer-events-none
        ${className}`}
      {...props}
    >
      {label}
    </button>
  );
}

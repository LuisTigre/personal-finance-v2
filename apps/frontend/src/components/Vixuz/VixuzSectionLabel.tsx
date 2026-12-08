/**
 * VixuzSectionLabel — uppercase label used inside sheets and detail panels.
 *
 * Design rules (design_rules.md §2):
 *   font-manrope 800, 9px, uppercase, tracking-[2px]
 *   color: white/40 by default
 */

import type { ReactNode } from 'react';

interface VixuzSectionLabelProps {
  children: ReactNode;
  className?: string;
}

export default function VixuzSectionLabel({ children, className = '' }: VixuzSectionLabelProps) {
  return (
    <span
      className={`text-[9px] font-extrabold uppercase tracking-[2px] text-white/40 font-manrope ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * VixuzSheet — reusable bottom sheet following Vixuz design rules.
 *
 * Usage:
 *   <VixuzSheet open={open} onClose={onClose} zIndex={150}>
 *     {children}
 *   </VixuzSheet>
 *
 * z-index hierarchy (design_rules.md §6):
 *   Detail sheet  → 150 (default)
 *   Merchant sheet → 300
 */

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

interface VixuzSheetProps {
  open: boolean;
  onClose: () => void;
  zIndex?: number;
  children: ReactNode;
  /** Override max sheet height. Default: 92vh */
  maxHeight?: string;
}

export default function VixuzSheet({
  open,
  onClose,
  zIndex = 150,
  children,
  maxHeight = '92vh',
}: VixuzSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);

  // Lock body scroll while open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  // Dismiss on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  return (
    <>
      {/* Backdrop */}
      <div
        style={{ zIndex }}
        className={`fixed inset-0 bg-dark-neutral-overlay transition-opacity duration-300 ${
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sheet */}
      <div
        ref={sheetRef}
        style={{
          zIndex: zIndex + 1,
          maxHeight,
          paddingBottom: 'env(safe-area-inset-bottom, 20px)',
          transform: open ? 'translateY(0)' : 'translateY(100%)',
          transition: 'transform 0.35s cubic-bezier(0.32,0.72,0,1)',
        }}
        className="fixed bottom-0 left-0 right-0 rounded-t-[20px] bg-dark-neutral-surface border-t border-dark-neutral-border overflow-y-auto no-scrollbar"
        role="dialog"
        aria-modal="true"
      >
        {/* Handle bar */}
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mt-3 mb-5" />
        {children}
      </div>
    </>
  );
}

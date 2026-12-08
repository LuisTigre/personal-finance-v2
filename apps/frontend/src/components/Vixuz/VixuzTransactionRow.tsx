/**
 * VixuzTransactionRow — Vixuz-styled transaction row.
 * Uses only props passed in — no context calls, no external hooks.
 * Safe to render with mock data or real data.
 */

import { useRef, useCallback } from 'react';
import type { Transaction } from '../../data/transactions';
import VixuzUnreviewedDot from './VixuzUnreviewedDot';

interface VixuzTransactionRowProps {
  tx: Transaction;
  isActive?: boolean;
  onOpen: (id: string) => void;
  onSelect?: (id: string) => void;
}

/** Circular merchant icon with initials */
function MerchantIcon({ name }: { name: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || '?';

  return (
    <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 bg-[#5b96f1]/15 text-[#5b96f1] font-manrope font-extrabold text-[11px] select-none">
      {initials}
    </div>
  );
}

export default function VixuzTransactionRow({
  tx,
  isActive = false,
  onOpen,
  onSelect,
}: VixuzTransactionRowProps) {
  // ── Touch gesture system ──────────────────────────────────────────────────
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const detailPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);
  const movedRef = useRef(false);
  const triggeredRef = useRef(false);
  const isTouchRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (longPressRef.current) clearTimeout(longPressRef.current);
    if (detailPressRef.current) clearTimeout(detailPressRef.current);
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    isTouchRef.current = e.pointerType === 'touch' || e.pointerType === 'pen';
    movedRef.current = false;
    triggeredRef.current = false;
    originRef.current = { x: e.clientX, y: e.clientY };
    clearTimers();

    if (isTouchRef.current) {
      longPressRef.current = setTimeout(() => {
        triggeredRef.current = true;
        onSelect?.(tx.id);
      }, 75);
      detailPressRef.current = setTimeout(() => {
        triggeredRef.current = true;
        onOpen(tx.id);
      }, 1000);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isTouchRef.current || !originRef.current) return;
    const dx = e.clientX - originRef.current.x;
    const dy = e.clientY - originRef.current.y;
    if (dx * dx + dy * dy > 100) {
      movedRef.current = true;
      clearTimers();
    }
  };

  const handlePointerUp = () => {
    clearTimers();
    if (triggeredRef.current || movedRef.current) return;
    onOpen(tx.id);
  };

  // ── Display values ────────────────────────────────────────────────────────
  const name = tx.description || tx.merchant || 'Unnamed';
  const sub = tx.merchant && tx.merchant !== name ? tx.merchant : tx.account || '';
  const isIncome = tx.income === true;

  // Amount: use amountValue if available, else parse from amount string
  const numericAmount =
    typeof tx.amountValue === 'number'
      ? tx.amountValue
      : parseFloat((tx.amount || '0').replace(/[^0-9.,-]/g, '').replace(',', '.')) || 0;

  const absAmount = Math.abs(numericAmount);
  const amountDisplay = absAmount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const currency = tx.currency || 'PLN';

  return (
    <div
      className={[
        'flex items-center gap-3 px-4 py-2.5 cursor-pointer select-none touch-manipulation',
        'transition-colors duration-150 border-b border-white/[0.04]',
        isActive ? 'bg-[#5b96f1]/10' : 'hover:bg-white/[0.02] active:bg-white/[0.03]',
      ].join(' ')}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={clearTimers}
      onPointerCancel={clearTimers}
    >
      {/* Icon */}
      <MerchantIcon name={name} />

      {/* Name + sub */}
      <div className="flex-1 min-w-0 flex flex-col justify-center gap-[2px]">
        <p className="font-manrope font-extrabold text-[11px] text-white truncate leading-tight">
          {name}
        </p>
        {sub && (
          <p className="font-manrope font-bold text-[8px] text-white/60 tracking-wide truncate">
            {sub}
          </p>
        )}
      </div>

      {/* Category chip */}
      {tx.category && (
        <span className="shrink-0 inline-flex items-center gap-1 px-2.5 h-5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[9px] font-extrabold uppercase font-manrope text-white/70 truncate max-w-[80px]">
          {tx.categoryEmoji && <span className="text-[10px]">{tx.categoryEmoji}</span>}
          {tx.category}
        </span>
      )}

      {/* Amount + dot */}
      <div className="shrink-0 flex items-center gap-1.5 min-w-[4rem] justify-end">
        <span className={`font-manrope font-bold tabular-nums text-[13px] leading-none ${isIncome ? 'text-[#22c55e]' : 'text-white'}`}>
          <span className="text-[9px] font-extrabold opacity-60">
            {isIncome ? '+' : ''}{currency}
          </span>
          {amountDisplay}
        </span>
        {!tx.isReviewed && <VixuzUnreviewedDot />}
      </div>
    </div>
  );
}

/**
 * VixuzTransactionRow — transaction list row in Vixuz mockup style.
 *
 * Visual rules (design_rules.md §3, §4, §5):
 *   - 5-column grid: [icon] [merchant+account] [tag] [category] [amount+dot]
 *   - Merchant name: Manrope 800, 11px, white/100
 *   - Account sub-label: Manrope 700, 8px, white/70, tracking-wide
 *   - Income amount: #22c55e
 *   - Unreviewed dot: #007aff, pulsing
 *   - Row active bg: rgba(91,150,241,0.10)
 *   - Row hover bg: rgba(255,255,255,0.02)
 *   - Touch: 75ms → select mode; 1000ms → open detail; scroll cancels
 */

import { useRef, useState, useCallback } from 'react';
import type { Transaction } from '../../data/transactions';
import { VixuzUnreviewedDot } from './index';
import { resolveCategoryVisual } from '../../lib/categoryColor';
import { splitCurrencyParts, getNumericAmount, shortenAccountLabel } from '../../lib/transactions';
import { useTags } from '../../contexts/TagsContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';

interface VixuzTransactionRowProps {
  tx: Transaction;
  isActive?: boolean;
  onOpen: (id: string) => void;
  onSelect?: (id: string) => void;
}

/** Merchant initials fallback icon (1-2 chars) */
function MerchantIcon({ name, categoryClass }: { name: string; categoryClass?: string }) {
  // Try to extract a color hint from categoryClass (e.g. "bg-cat-food/15 text-cat-food")
  const textColorMatch = categoryClass?.match(/text-([a-z-]+)/);
  const colorClass = textColorMatch ? `text-${textColorMatch[1]}` : 'text-[#5b96f1]';
  const bgClass = textColorMatch ? `bg-${textColorMatch[1]}/15` : 'bg-[#5b96f1]/15';

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${bgClass} ${colorClass} font-manrope font-extrabold text-[11px] select-none`}
    >
      {initials || '?'}
    </div>
  );
}

export default function VixuzTransactionRow({ tx, isActive = false, onOpen, onSelect }: VixuzTransactionRowProps) {
  const { getTagById } = useTags();
  const { currentEnvironment } = useEnvironment();
  const baseCurrency = currentEnvironment?.baseCurrency || 'PLN';

  const categoryVisual = resolveCategoryVisual(tx.categoryClass);
  const amountValue = getNumericAmount(tx);
  const currency = tx.currency || baseCurrency;
  const { symbol, number } = splitCurrencyParts(amountValue, currency);

  // ── Touch gesture system (design_rules.md §10) ───────────────────────────
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const detailPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);
  const movedRef = useRef(false);
  const triggeredRef = useRef(false);
  const isTouchRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (longPressRef.current) clearTimeout(longPressRef.current);
    if (detailPressRef.current) clearTimeout(detailPressRef.current);
    longPressRef.current = null;
    detailPressRef.current = null;
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    isTouchRef.current = e.pointerType === 'touch' || e.pointerType === 'pen';
    movedRef.current = false;
    triggeredRef.current = false;
    originRef.current = { x: e.clientX, y: e.clientY };
    clearTimers();

    if (isTouchRef.current) {
      // 75ms → enter select mode
      longPressRef.current = setTimeout(() => {
        triggeredRef.current = true;
        onSelect?.(tx.id);
      }, 75);
      // 1000ms → open detail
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
    // Desktop click or short touch tap → open detail
    onOpen(tx.id);
    if (!isTouchRef.current) onSelect?.(tx.id);
  };

  // ── Category chip ─────────────────────────────────────────────────────────
  const categoryChip = tx.category ? (
    <span
      className="inline-flex items-center gap-1 px-2.5 h-5 rounded-full text-[9px] font-extrabold uppercase font-manrope truncate max-w-[88px]"
      style={categoryVisual.chipStyle}
    >
      {tx.categoryEmoji && <span className="text-[10px]">{tx.categoryEmoji}</span>}
      {tx.category}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 px-2.5 h-5 rounded-full border border-dashed border-white/10 text-[9px] font-extrabold text-[#486e9e] font-manrope">
      + CAT
    </span>
  );

  // ── Tag pill ──────────────────────────────────────────────────────────────
  const firstTag = tx.tagIds?.[0] ? getTagById(tx.tagIds[0]) : null;
  const tagPill = tx.tagIds && tx.tagIds.length > 0 ? (
    <div className="flex items-center gap-1 px-2 h-5 rounded-full bg-white/[0.05] border border-white/[0.08]">
      <div
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${firstTag?.hex ? '' : firstTag?.dotColor || 'bg-white'}`}
        style={firstTag?.hex ? { backgroundColor: firstTag.hex } : {}}
      />
      <span className="text-[9px] font-extrabold text-[#486e9e] font-manrope">{tx.tagIds.length}</span>
    </div>
  ) : null;

  return (
    <div
      className={`
        flex items-center gap-3 px-4 py-2.5 cursor-pointer select-none touch-manipulation transition-colors duration-150
        border-b border-white/[0.04]
        ${isActive ? 'bg-[#5b96f1]/10' : 'hover:bg-white/[0.02] active:bg-white/[0.03]'}
      `}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={clearTimers}
      onPointerCancel={clearTimers}
      data-id={tx.id}
    >
      {/* ── Merchant icon ── */}
      <MerchantIcon name={tx.merchant || tx.description || '?'} categoryClass={tx.categoryClass} />

      {/* ── Merchant + account ── */}
      <div className="flex-1 min-w-0 flex flex-col justify-center gap-[2px]">
        <p className="font-manrope font-extrabold text-[11px] text-white truncate leading-tight">
          {tx.description || tx.merchant || 'Unnamed'}
        </p>
        <p className="font-manrope font-bold text-[8px] text-white/70 tracking-wide truncate">
          <span className="md:hidden">
            {[tx.merchant, shortenAccountLabel(tx.account)].filter(Boolean).join(' · ')}
          </span>
          <span className="hidden md:inline">
            {[tx.merchant, tx.account].filter(Boolean).join(' · ')}
          </span>
        </p>
      </div>

      {/* ── Tag pill (optional) ── */}
      {tagPill && <div className="shrink-0">{tagPill}</div>}

      {/* ── Category chip ── */}
      <div className="shrink-0">{categoryChip}</div>

      {/* ── Amount + unreviewed dot ── */}
      <div className="shrink-0 flex items-center gap-1.5 min-w-[4rem] justify-end">
        <span
          className={`font-manrope font-bold tabular-nums text-[13px] leading-none ${tx.income ? 'text-[#22c55e]' : 'text-white'}`}
        >
          <span className="text-[9px] font-extrabold opacity-60">{tx.income ? '+' : ''}{symbol}</span>
          {number}
        </span>
        {!tx.isReviewed && <VixuzUnreviewedDot />}
      </div>
    </div>
  );
}

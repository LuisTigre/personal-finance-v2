/**
 * VixuzTransactionRow — Vixuz-styled transaction row.
 * Supports bundle rows (collapse/expand) and sub-item clicks.
 * Uses only props passed in — no context calls, no external hooks.
 */

import { useState, useRef, useCallback } from 'react';
import type { Transaction, SubItem } from '../../data/transactions';
import VixuzUnreviewedDot from './VixuzUnreviewedDot';

interface VixuzTransactionRowProps {
  tx: Transaction;
  isActive?: boolean;
  onOpen: (id: string) => void;
  onSubItemOpen?: (subItem: SubItem, parentTx: Transaction) => void;
  onSelect?: (id: string) => void;
}

/** Circular merchant icon — gradient if colors provided, else initials */
function MerchantIcon({
  name,
  display,
  primaryColor,
  secondaryColor,
  size = 36,
}: {
  name: string;
  display?: string;
  primaryColor?: string;
  secondaryColor?: string;
  size?: number;
}) {
  const label =
    display ||
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') ||
    '?';

  const hasColors = primaryColor && secondaryColor;
  const fontSize = size <= 28 ? 8 : size <= 36 ? 11 : 13;

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        fontFamily: 'Manrope, sans-serif',
        fontWeight: 900,
        fontSize,
        userSelect: 'none',
        ...(hasColors
          ? {
              background: `linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%)`,
              color: '#fff',
            }
          : {
              background: 'rgba(91,150,241,0.15)',
              color: '#5b96f1',
            }),
      }}
    >
      {label}
    </div>
  );
}

/** Chevron icon for bundle rows */
function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      style={{
        transition: 'transform 0.2s ease',
        transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
        flexShrink: 0,
        color: '#7d8590',
      }}
    >
      <path d="M4 2.5 L7.5 6 L4 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function VixuzTransactionRow({
  tx,
  isActive = false,
  onOpen,
  onSubItemOpen,
  onSelect,
}: VixuzTransactionRowProps) {
  const [bundleOpen, setBundleOpen] = useState(false);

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
        if (tx.isBundle) {
          setBundleOpen((v) => !v);
        } else {
          onOpen(tx.id);
        }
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
    if (tx.isBundle) {
      setBundleOpen((v) => !v);
    } else {
      onOpen(tx.id);
    }
  };

  // ── Display values ────────────────────────────────────────────────────────
  const name = tx.description || tx.merchant || 'Unnamed';
  const sub = tx.merchant && tx.merchant !== name ? tx.merchant : tx.account || '';
  const isIncome = tx.income === true;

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
    <div>
      {/* ── Main row ── */}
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
        {/* Bundle chevron */}
        {tx.isBundle && <ChevronIcon open={bundleOpen} />}

        {/* Icon */}
        <MerchantIcon
          name={name}
          display={tx.merchantDisplay}
          primaryColor={tx.merchantPrimaryColor}
          secondaryColor={tx.merchantSecondaryColor}
        />

        {/* Name + sub */}
        <div className="flex-1 min-w-0 flex flex-col justify-center gap-[2px]">
          <p className="font-manrope font-extrabold text-[11px] text-white truncate leading-tight">
            {name}
          </p>
          {sub && (
            <p className="font-manrope font-bold text-[8px] text-white/60 tracking-wide truncate">
              {sub}
              {tx.isBundle && tx.subItems && (
                <span className="ml-1 opacity-50">· {tx.subItems.length} items</span>
              )}
            </p>
          )}
        </div>

        {/* Category chip */}
        {tx.category && !tx.isBundle && (
          <span className="shrink-0 inline-flex items-center gap-1 px-2.5 h-5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[9px] font-extrabold uppercase font-manrope text-white/70 truncate max-w-[80px]">
            {tx.categoryEmoji && <span className="text-[10px]">{tx.categoryEmoji}</span>}
            {tx.category}
          </span>
        )}

        {/* Amount + dot */}
        <div className="shrink-0 flex items-center gap-1.5 min-w-[4rem] justify-end">
          <span
            className={`font-manrope font-bold tabular-nums text-[13px] leading-none ${
              isIncome ? 'text-[#22c55e]' : 'text-white'
            }`}
          >
            <span className="text-[9px] font-extrabold opacity-60">
              {isIncome ? '+' : ''}{currency}
            </span>
            {amountDisplay}
          </span>
          {!tx.isReviewed && <VixuzUnreviewedDot />}
        </div>
      </div>

      {/* ── Bundle sub-items ── */}
      {tx.isBundle && bundleOpen && tx.subItems && tx.subItems.length > 0 && (
        <div
          style={{
            background: 'rgba(255,255,255,0.015)',
            borderBottom: '1px solid rgba(255,255,255,0.04)',
          }}
        >
          {tx.subItems.map((item) => (
            <SubItemRow
              key={item.id}
              item={item}
              parentTx={tx}
              onOpen={onSubItemOpen}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** Sub-item row inside a bundle */
function SubItemRow({
  item,
  parentTx,
  onOpen,
}: {
  item: SubItem;
  parentTx: Transaction;
  onOpen?: (subItem: SubItem, parentTx: Transaction) => void;
}) {
  const isIncome = item.income === true;
  const absAmt = Math.abs(item.amountValue ?? (parseFloat(item.amount.replace(',', '.')) || 0));
  const amtDisplay = absAmt.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <div
      className="flex items-center gap-3 pl-10 pr-4 py-2 cursor-pointer touch-manipulation hover:bg-white/[0.02] active:bg-white/[0.04] transition-colors border-b border-white/[0.03]"
      onClick={() => onOpen?.(item, parentTx)}
    >
      {/* Sub icon */}
      <MerchantIcon
        name={item.name}
        primaryColor={parentTx.merchantPrimaryColor}
        secondaryColor={parentTx.merchantSecondaryColor}
        size={28}
      />

      {/* Name + qty */}
      <div className="flex-1 min-w-0">
        <p className="font-manrope font-bold text-[10px] text-white/90 truncate leading-tight">
          {item.qty && <span className="text-white/40 mr-1">{item.qty}</span>}
          {item.name}
        </p>
        {item.category && (
          <p className="font-manrope text-[8px] text-white/40 truncate mt-0.5">
            {item.categoryEmoji} {item.category}
          </p>
        )}
      </div>

      {/* Amount */}
      <span
        className={`font-manrope font-bold tabular-nums text-[12px] shrink-0 ${
          isIncome ? 'text-[#22c55e]' : 'text-white/80'
        }`}
      >
        {isIncome ? '+' : ''}zł {amtDisplay}
      </span>
    </div>
  );
}

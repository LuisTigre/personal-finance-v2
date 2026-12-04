import React from 'react';

/**
 * Shared layout shell for both the header row and transaction data rows.
 *
 * variant="header"  — renders the sticky column-label bar (hidden on mobile).
 * variant="row"     — renders a data row using the table-row-condensed utility.
 *
 * Column structure (identical for both variants):
 *   [leading]  [merchant]  [tags]  [category]  [amount]
 * Mobile: merchant is about half the row. Tags, category, and amount share
 * the other half, and the amount stays at least 5.5rem wide. The desktop
 * category column is wide enough for the item-count badge.
 */

interface TransactionRowLayoutProps {
  variant: 'header' | 'row';
  /** Checkbox and optional expand-button area */
  leading: React.ReactNode;
  /** Col 1 — merchant name + account subtitle, or "Master selection" label */
  merchant: React.ReactNode;
  /** Col 2 — tag pills exclusively */
  tags: React.ReactNode;
  /** Col 3 — category chip, or "Category" label */
  category: React.ReactNode;
  /** Col 4 — amount + review dot, or "Amount" label */
  amount: React.ReactNode;
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onDoubleClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerLeave?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerCancel?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onTouchStart?: (e: React.TouchEvent<HTMLDivElement>) => void;
  onTouchEnd?: (e: React.TouchEvent<HTMLDivElement>) => void;
  'data-id'?: string;
}

export function TransactionRowLayout({
  variant,
  leading,
  merchant,
  tags,
  category,
  amount,
  className = '',
  onClick,
  onDoubleClick,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onTouchStart,
  onTouchEnd,
  'data-id': dataId,
}: TransactionRowLayoutProps) {
  const isHeader = variant === 'header';

  const outerClass = isHeader
    ? `hidden md:flex items-center px-6 h-10 gap-3 border-b border-white/[0.08] hover:bg-white/[0.02] transition-colors cursor-pointer group select-none ${className}`
    : `table-row-condensed group transaction-row select-none touch-manipulation max-md:!grid max-md:grid-cols-[minmax(0,1fr)_minmax(0,0.25fr)_minmax(0,0.25fr)_minmax(5.5rem,0.5fr)] ${className}`;

  return (
    <div
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerLeave}
      onPointerCancel={onPointerCancel}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      data-id={dataId}
      className={outerClass.trim()}
    >

      {/* ── Leading: checkbox [+ expand] ── */}
      <div className={`${isHeader ? 'flex' : 'hidden md:flex'} items-center gap-1.5 shrink-0`}>
        {leading}
      </div>

      {/* ── Col 1: Merchant / Master-selection ── */}
      <div className={`min-w-0 overflow-hidden max-md:w-full md:flex-1 ${isHeader ? 'border-l pl-3' : 'border-l-0 pl-0 md:border-l md:pl-3'} border-white/[0.05] md:max-w-[280px]`}>
        {merchant}
      </div>

      {/* ── Col 2: Tags ── */}
      <div className="flex items-center justify-center min-w-0 overflow-hidden max-md:w-full md:shrink-0 md:w-[46px]" style={{ boxShadow: 'inset 1px 0 0 rgba(255,255,255,0.05)' }}>
        {tags}
      </div>

      {/* ── Col 3: Category ── */}
      <div className="min-w-0 overflow-hidden flex items-center justify-end max-md:w-full max-md:[&_button]:max-w-full md:flex-none md:w-[8.75rem] md:shrink-0 md:px-2 border-l border-white/[0.05]">
        {category}
      </div>

      {/* ── Col 4: Amount ── */}
      <div className="w-[5.5rem] max-md:!w-full md:w-24 shrink-0 flex items-center justify-end overflow-hidden border-l border-white/[0.05] pl-2 md:pl-3">
        {amount}
      </div>

    </div>
  );
}

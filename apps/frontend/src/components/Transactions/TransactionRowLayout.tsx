import React from 'react';

/**
 * Shared layout shell for both the header row and transaction data rows.
 *
 * variant="header"  — renders the sticky column-label bar (hidden on mobile).
 * variant="row"     — renders a data row using the table-row-condensed utility.
 *
 * Column structure (identical for both variants):
 *   [leading]  [merchant — flex-1]  [tags — fixed 6rem]  [category — fixed 16rem]  [amount — fixed 6rem]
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
  'data-id': dataId,
}: TransactionRowLayoutProps) {
  const isHeader = variant === 'header';

  const outerClass = isHeader
    ? `hidden md:flex items-center px-6 h-10 gap-3 border-b border-white/[0.08] hover:bg-white/[0.02] transition-colors cursor-pointer group ${className}`
    : `table-row-condensed group transaction-row ${className}`;

  return (
    <div onClick={onClick} data-id={dataId} className={outerClass.trim()}>

      {/* ── Leading: checkbox [+ expand] ── */}
      <div className="flex items-center gap-1.5 shrink-0">
        {leading}
      </div>

      {/* ── Col 1: Merchant / Master-selection ── */}
      <div className="flex-1 min-w-0 overflow-hidden border-l border-white/[0.05] pl-3 md:max-w-[280px]">
        {merchant}
      </div>

      {/* ── Col 2: Tags ── */}
      <div className="hidden md:flex items-center justify-center shrink-0" style={{ width: '46px', boxShadow: 'inset 1px 0 0 rgba(255,255,255,0.05)' }}>
        {tags}
      </div>

      {/* ── Col 3: Category ── */}
      <div className="flex-1 min-w-0 overflow-hidden flex items-center justify-end md:flex-none md:w-24 md:shrink-0 md:px-2 border-l border-white/[0.05]">
        {category}
      </div>

      {/* ── Col 4: Amount ── */}
      <div className="w-[5.5rem] md:w-24 shrink-0 flex items-center justify-end border-l border-white/[0.05] pl-3">
        {amount}
      </div>

    </div>
  );
}

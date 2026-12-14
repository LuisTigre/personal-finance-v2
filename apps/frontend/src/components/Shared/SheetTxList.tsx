/**
 * Transactions listed inside a goal's or a category's sheet, grouped by month,
 * newest first. Tapping one opens its detail sheet on top (onOpen).
 */
import { useState } from 'react';
import type { Transaction } from '../../data/transactions';
import { formatMoney } from '../../lib/currency';
import { txName } from '../VixuzActivity/format';

const PAGE = 30;

function txTime(tx: Transaction): number {
  const t = new Date(tx.transactionDate || tx.date).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export default function SheetTxList({
  transactions,
  currency,
  onOpen,
  empty = 'No transactions yet.',
}: {
  transactions: Transaction[];
  currency: string;
  onOpen: (txId: string) => void;
  empty?: string;
}) {
  const [shown, setShown] = useState(PAGE);
  if (transactions.length === 0) {
    return <p className="px-4 py-6 text-center text-[12px] text-[#7d8590]">{empty}</p>;
  }

  const sorted = [...transactions].sort((a, b) => txTime(b) - txTime(a));
  const visible = sorted.slice(0, shown);
  const monthOf = (tx: Transaction) =>
    new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(txTime(tx)));

  return (
    <div>
      {visible.map((tx, i) => {
        const month = monthOf(tx);
        // A month header above the first transaction of each month.
        const header = i === 0 || month !== monthOf(visible[i - 1]);
        const amount = tx.amountValue ?? 0;
        const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(txTime(tx)));
        return (
          <div key={tx.id}>
            {header && (
              <p className="px-4 pt-4 pb-1.5 text-[10px] font-extrabold uppercase tracking-[1.2px] text-[#486e9e]">{month}</p>
            )}
            <button
              type="button"
              onClick={() => onOpen(tx.id)}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors"
            >
              <span className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.06] flex items-center justify-center text-[16px] shrink-0">
                {tx.categoryEmoji || txName(tx).charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-white truncate">{txName(tx)}</span>
                <span className="block text-[11px] text-[#7d8590] truncate">{[day, tx.account].filter(Boolean).join(' · ')}</span>
              </span>
              <span className={`text-[13px] font-bold tabular-nums whitespace-nowrap ${tx.income ? 'text-[#3fb950]' : 'text-white'}`}>
                {tx.income ? '+' : ''}{formatMoney(Math.abs(amount), tx.currency || currency)}
              </span>
              <span className="material-symbols-outlined text-[16px] text-[#484f58] shrink-0">chevron_right</span>
            </button>
          </div>
        );
      })}
      {sorted.length > shown && (
        <button
          type="button"
          onClick={() => setShown((n) => n + PAGE)}
          className="mx-4 mt-2 w-[calc(100%-2rem)] h-9 rounded-xl border border-white/10 bg-white/[0.03] text-[12px] font-bold text-[#8a94a6] hover:text-white"
        >
          Show {Math.min(PAGE, sorted.length - shown)} more
        </button>
      )}
    </div>
  );
}

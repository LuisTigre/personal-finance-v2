import React from 'react';
import type { AccountTransaction } from '../../types/accounts';
import { formatMoney } from '../../lib/currency';

interface AccountTransactionFeedProps {
  transactions: AccountTransaction[];
  currency: string;
}

export default function AccountTransactionFeed({ transactions, currency }: AccountTransactionFeedProps) {
  const fmt = (num: number) => formatMoney(num, currency);

  // Simple grouping for demonstration
  const groups = [
    { title: 'December 2025', total: 562.80, items: transactions.slice(0, 1) },
    { title: 'Today', items: transactions.slice(1, 2) },
    { title: 'Yesterday', items: transactions.slice(2, 3) },
    { title: 'Tuesday, December 9', items: transactions.slice(3, 4) },
  ];

  // Color mapping helper for vivid tags
  const getCategoryStyle = (category: string) => {
    const lower = category.toLowerCase();
    if (lower.includes('restaurant')) return 'bg-green-500/15 text-green-400 border-green-500/20';
    if (lower.includes('subway')) return 'bg-blue-500/15 text-blue-400 border-blue-500/20';
    if (lower.includes('groceries')) return 'bg-lime-500/15 text-lime-400 border-lime-500/20';
    if (lower.includes('pets')) return 'bg-orange-500/15 text-orange-400 border-orange-500/20';
    return 'bg-white/5 text-[#486e9e] border-white/5';
  };

  return (
    <div className="px-8 pb-24 space-y-8">
      {groups.map((group, idx) => (
        <div key={idx} className="space-y-3">
          <div className="flex justify-between items-center px-4 border-b border-white/[0.03] pb-2 mb-2">
            <h5 className="app-text-label !text-[#486e9e]">{group.title}</h5>
            {group.total && <span className="app-text-data !text-[#8a94a6] tabular-nums">{fmt(group.total)}</span>}
          </div>

          <div className="space-y-px">
            {group.items.map(tx => (
              <div key={tx.id} className="table-row-condensed gap-4">
                {/* Checkbox */}
                <div className="flex-shrink-0 w-4 h-4 rounded border border-white/10 flex items-center justify-center text-transparent group-hover:border-[#5b96f1] transition-all">
                  <span className="material-symbols-outlined text-[12px]">check</span>
                </div>

                {/* Main Content: Merchant & Badges */}
                <div className="flex-1 flex items-center justify-between min-w-0">
                  <span className="table-text-primary">
                    {tx.merchant}
                  </span>

                  <div className="flex items-center gap-4 flex-shrink-0">
                    {/* Count Badge Slot */}
                    <div className="w-10 flex justify-end">
                      {tx.count && (
                        <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 app-text-label !text-[9px]">
                          <span className="w-1 h-1 rounded-full bg-red-400" /> {tx.count}
                        </div>
                      )}
                    </div>

                    {/* Category Badge Slot */}
                    <div className="w-24 flex justify-end">
                      <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border app-text-label !text-[9px] truncate max-w-full ${getCategoryStyle(tx.category)}`}>
                        {tx.categoryEmoji} {tx.category.length > 8 ? `${tx.category.slice(0, 7)}...` : tx.category}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Amount */}
                <span className="table-text-amount">
                  {fmt(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

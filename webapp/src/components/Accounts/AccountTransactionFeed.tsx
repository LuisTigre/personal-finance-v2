import React from 'react';
import type { AccountTransaction } from '../../types/accounts';

interface AccountTransactionFeedProps {
  transactions: AccountTransaction[];
}

export default function AccountTransactionFeed({ transactions }: AccountTransactionFeedProps) {
  const fmt = (num: number) => 
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);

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
    <div className="px-12 pb-24 space-y-12">
      {groups.map((group, idx) => (
        <div key={idx} className="space-y-6">
          <div className="flex justify-between items-center border-b border-white/5 pb-4">
            <h5 className="text-[15px] font-bold text-white opacity-80">{group.title}</h5>
            {group.total && <span className="text-[14px] font-bold text-[#8a94a6] tabular-nums">{fmt(group.total)}</span>}
          </div>

          {/* Ungrouped Items - Flush with headers per benchmark */}
          <div className="space-y-0.5">
            {group.items.map(tx => (
              <div key={tx.id} className="flex items-center gap-5 p-4 -mx-4 rounded-xl hover:bg-white/[0.03] transition-all group cursor-pointer">
                {/* Checkbox */}
                <div className="flex-shrink-0 w-5 h-5 rounded-md border-2 border-white/10 flex items-center justify-center text-transparent group-hover:border-[#5b96f1] transition-all">
                  <span className="material-symbols-outlined text-[16px]">check</span>
                </div>

                {/* Main Content: Merchant & Badges */}
                <div className="flex-1 flex items-center justify-between min-w-0">
                  <span className="text-[15px] font-bold text-white group-hover:text-[#5b96f1] transition-colors truncate mr-6">
                    {tx.merchant}
                  </span>
                  
                  <div className="flex items-center gap-4 flex-shrink-0">
                    {/* Count Badge Slot */}
                    <div className="w-12 flex justify-end">
                      {tx.count && (
                        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/5 text-[10px] font-extrabold text-[#486e9e]">
                          <span className="w-1 h-1 rounded-full bg-red-400" /> {tx.count}
                        </div>
                      )}
                    </div>

                    {/* Category Badge Slot */}
                    <div className="w-28 flex justify-end">
                      <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-extrabold uppercase tracking-[0.5px] truncate max-w-full ${getCategoryStyle(tx.category)}`}>
                        {tx.categoryEmoji} {tx.category.length > 8 ? `${tx.category.slice(0, 7)}...` : tx.category}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Amount */}
                <span className="flex-shrink-0 w-24 text-right text-[16px] font-bold text-white tabular-nums tracking-tight">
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

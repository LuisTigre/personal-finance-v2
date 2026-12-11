import React from 'react';
import type { AccountTransaction } from '../../types/accounts';
import { formatMoney } from '../../lib/currency';
import { formatRegistered, partitionFresh } from '../../lib/listDates';

interface AccountTransactionFeedProps {
  transactions: AccountTransaction[];
  freshIds?: string[];
  currency: string;
}

export default function AccountTransactionFeed({ transactions, freshIds = [], currency }: AccountTransactionFeedProps) {
  const fmt = (num: number) => formatMoney(num, currency);

  const stripTime = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

  const getDateLabel = (value: string) => {
    const date = stripTime(new Date(value));
    const today = stripTime(new Date());
    const diffDays = Math.round((today.getTime() - date.getTime()) / 86400000);

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';

    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }).format(date);
  };

  const { fresh, rest } = partitionFresh(transactions, freshIds);
  rest.sort((a, b) =>
    new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime(),
  );

  const groupMap = new Map<string, { title: string; items: AccountTransaction[]; total: number }>();
  rest.forEach((tx) => {
    const key = tx.transactionDate.slice(0, 10);
    const existing = groupMap.get(key);
    if (existing) {
      existing.items.push(tx);
      existing.total += tx.income ? tx.amount : -tx.amount;
      return;
    }

    groupMap.set(key, {
      title: getDateLabel(tx.transactionDate),
      items: [tx],
      total: tx.income ? tx.amount : -tx.amount,
    });
  });

  const groups = [
    ...fresh.map((tx) => ({
      key: `fresh:${tx.id}`,
      title: `Just added · ${getDateLabel(tx.transactionDate)}`,
      items: [tx],
      total: tx.income ? tx.amount : -tx.amount,
    })),
    ...Array.from(groupMap.entries()).map(([key, group]) => ({ key, ...group })),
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
      {groups.map((group) => (
        <div key={group.key} className="space-y-3">
          <div className="flex justify-between items-center px-4 border-b border-white/[0.03] pb-2 mb-2">
            <h5 className="app-text-label !text-[#486e9e]">{group.title}</h5>
            <span className={`app-text-data tabular-nums ${group.total >= 0 ? '!text-[#22c55e]' : '!text-[#ef4444]'}`}>
              {group.total >= 0 ? '+' : '-'}{fmt(Math.abs(group.total))}
            </span>
          </div>

          <div className="space-y-px">
            {group.items.map(tx => (
              <div key={tx.id} className="table-row-condensed gap-4">
                {/* Checkbox */}
                <div className="hidden md:flex flex-shrink-0 w-4 h-4 rounded border border-white/10 items-center justify-center text-transparent group-hover:border-[#5b96f1] transition-all">
                  <span className="material-symbols-outlined text-[12px]">check</span>
                </div>

                {/* Main Content: Merchant & Badges */}
                <div className="flex-1 flex items-center justify-between min-w-0">
                  <span className="table-text-primary min-w-0">
                    <span className="block truncate">{tx.merchant}</span>
                    {tx.createdAt && (
                      <span className="block truncate text-[10px] font-medium text-[#4e617d]">Registered {formatRegistered(tx.createdAt)}</span>
                    )}
                  </span>

                  <div className="flex items-center gap-4 flex-shrink-0">
                    {/* Count Badge Slot */}
                    <div className="hidden md:flex w-10 justify-end">
                      {tx.count && (
                        <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 app-text-label !text-[9px]">
                          <span className="w-1 h-1 rounded-full bg-red-400" /> {tx.count}
                        </div>
                      )}
                    </div>

                    {/* Category Badge Slot */}
                    <div className="hidden md:flex w-24 justify-end">
                      <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border app-text-label !text-[9px] truncate max-w-full ${getCategoryStyle(tx.category)}`}>
                        {tx.categoryEmoji} {tx.category.length > 8 ? `${tx.category.slice(0, 7)}...` : tx.category}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Amount */}
                <span className={`table-text-amount ${tx.income ? '!text-[#22c55e]' : ''}`}>
                  {tx.income ? '+' : ''}{fmt(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

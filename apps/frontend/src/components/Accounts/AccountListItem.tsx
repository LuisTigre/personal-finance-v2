import React from 'react';
import type { AccountRecord } from '../../types/accounts';
import { formatMoney } from '../../lib/currency';

interface AccountListItemProps {
  account: AccountRecord;
  isSelected: boolean;
  onClick: () => void;
  onEdit: (e: React.MouseEvent) => void;
}

export default function AccountListItem({ account, isSelected, onClick, onEdit }: AccountListItemProps) {
  const fmt = (num: number) => formatMoney(num, account.currency);

  return (
    <div
      onClick={onClick}
      className={`table-row-condensed border-l-4 group box-border w-full min-w-0 justify-between !px-4 md:!px-6 ${isSelected ? 'is-selected' : ''}`}
    >
      {/* Left: Metadata */}
      <div className="flex items-center gap-3 md:gap-4 min-w-0 flex-1 md:flex-[1.5]">
        <div className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center transition-transform group-hover:scale-110 shadow-lg overflow-hidden select-none ${isSelected ? 'bg-[#5b96f1] text-white' : 'bg-white/5 text-[#8a94a6]'}`}>
          <span className={account.icon.length > 2 ? "material-symbols-outlined text-[18px] pointer-events-none" : "text-[18px] pointer-events-none"}>
            {account.icon}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <h4 className="table-text-primary leading-tight truncate">{account.name}</h4>
              {account.maskedNumber && (
                <span className="table-text-secondary tabular-nums opacity-70 shrink-0">{account.maskedNumber}</span>
              )}
          </div>
          <p className="table-text-secondary opacity-50 truncate">{account.connectionAge}</p>
        </div>
      </div>

      {/* Center: Sparkline (desktop). Hidden on mobile so the balance stays on screen. */}
      <div className="hidden md:block flex-1 h-6 px-4 opacity-70 group-hover:opacity-100 transition-opacity">
        <svg className="w-full h-full overflow-visible" viewBox="0 0 100 40" preserveAspectRatio="none">
          <path 
            d={account.sparklinePath} 
            fill="none" 
            stroke={account.trend === 'up' ? '#22c55e' : '#ef4444'} 
            strokeWidth="3" 
            strokeLinecap="round" 
            strokeLinejoin="round" 
          />
        </svg>
      </div>

      {/* Right: Balance, Change & Edit */}
      <div className="flex items-center gap-2 md:gap-6 justify-end shrink-0">
        <div className={`px-2 py-0.5 rounded-full app-text-label border shrink-0 ${account.trend === 'up' ? 'bg-[#22c55e]/10 !text-[#22c55e] border-[#22c55e]/10' : 'bg-[#ef4444]/10 !text-[#ef4444] border-[#ef4444]/10'}`}>
          <span className="text-[7px] mr-1 lowercase tracking-normal font-normal">●</span> {Math.abs(account.changePercent).toFixed(1)}%
        </div>
        <span className="table-text-amount !w-auto md:!w-24 text-right whitespace-nowrap shrink-0">
          {fmt(account.balance)}
        </span>
        <button
          onClick={onEdit}
          className="opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity text-[#4e617d] hover:text-[#5b96f1] p-1 rounded"
          title="Edit account"
        >
          <span className="material-symbols-outlined text-[16px]">edit</span>
        </button>
      </div>
    </div>
  );
}

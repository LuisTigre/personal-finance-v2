import React from 'react';
import type { AccountRecord } from '../../types/accounts';

interface AccountListItemProps {
  account: AccountRecord;
  isSelected: boolean;
  onClick: () => void;
}

export default function AccountListItem({ account, isSelected, onClick }: AccountListItemProps) {
  const fmt = (num: number) => 
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);

  return (
    <div 
      onClick={onClick}
      className={`group flex items-center justify-between px-6 py-4 cursor-pointer transition-all border-l-4
        ${isSelected ? 'bg-white/[0.03] border-[#5b96f1]' : 'hover:bg-white/[0.02] border-transparent'}
      `}
    >
      {/* Left: Metadata */}
      <div className="flex items-center gap-4 flex-[1.5]">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-[20px] transition-transform group-hover:scale-110 shadow-lg overflow-hidden select-none ${isSelected ? 'bg-[#5b96f1] text-white' : 'bg-white/5 text-[#8a94a6]'}`}>
          <span className="material-symbols-outlined pointer-events-none">{account.icon}</span>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h4 className="text-[15px] font-bold text-white leading-tight">{account.name}</h4>
            <span className="text-[13px] font-bold text-[#486e9e] tabular-nums">{account.maskedNumber}</span>
          </div>
          <p className="text-[12px] font-bold text-[#4e617d] mt-0.5">{account.connectionAge}</p>
        </div>
      </div>

      {/* Center: Sparkline */}
      <div className="flex-1 h-8 px-4 opacity-80 group-hover:opacity-100 transition-opacity">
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

      {/* Right: Balance & Change */}
      <div className="flex items-center gap-6 justify-end flex-1">
        <div className="bg-[#22c55e]/10 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-[#22c55e] border border-[#22c55e]/10">
          <span className="text-[8px] mr-1">●</span> {account.changePercent.toFixed(2)}%
        </div>
        <span className="text-[16px] font-bold text-white tabular-nums tracking-tight w-24 text-right">
          {fmt(account.balance)}
        </span>
      </div>
    </div>
  );
}

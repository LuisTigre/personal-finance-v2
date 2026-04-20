import React, { useState } from 'react';
import type { AccountRecord } from '../../types/accounts';

interface AccountDetailViewProps {
  account: AccountRecord;
}

export default function AccountDetailView({ account }: AccountDetailViewProps) {
  const [activeRange, setActiveRange] = useState('1W');
  const ranges = ['1W', '1M', '3M', 'YTD', '1Y', 'ALL'];

  const fmt = (num: number) => 
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);

  return (
    <div className="p-8 space-y-8">
      {/* Top Row: Icon & Status */}
      <div className="flex justify-between items-center">
        <div className="w-10 h-10 rounded-full bg-[#5b96f1] flex items-center justify-center text-white shadow-lg overflow-hidden border border-white/10">
          <span className={account.icon.length > 2 ? "material-symbols-outlined text-[18px]" : "text-[20px]"}>
            {account.icon}
          </span>
        </div>
        <div className="bg-[#22c55e]/15 px-3 py-1 rounded-full app-text-label !text-[#22c55e] flex items-center gap-1.5 border border-[#22c55e]/10">
          <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]" />
          21.23%
        </div>
      </div>

      {/* Main Row: Title & Balance */}
      <div className="flex justify-between items-baseline">
        <h2 className="app-text-title !text-[24px] tracking-tight">{account.name}</h2>
        <div className="flex items-center gap-3">
          <span className="app-text-title !text-[20px] tabular-nums">{fmt(account.balance)}</span>
          {account.limit && (
            <>
              <span className="text-[#4e617d] font-light text-[18px]">/</span>
              <span className="app-text-data !text-[#4e617d] !text-[14px] tabular-nums mt-1">{fmt(account.limit)}</span>
            </>
          )}
        </div>
      </div>

      {/* Account Large Chart Area */}
      <div className="relative pt-4 space-y-10">
        <div className="h-28 relative overflow-visible">
          <svg className="w-full h-full overflow-visible" viewBox="0 0 1000 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="detailGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22c55e" stopOpacity="0.15" />
                <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path 
               d={`${account.detailChartPath} L 1000 100 L 0 100 Z`}
               fill="url(#detailGrad)"
            />
            <path 
               d={account.detailChartPath} 
               fill="none" 
               stroke="#22c55e" 
               strokeWidth="3.5" 
               strokeLinecap="round" 
               strokeLinejoin="round" 
               filter="drop-shadow(0 0 8px rgba(34, 197, 94, 0.4))"
            />
            <circle cx="1000" cy="20" r="5" className="fill-[#020914] stroke-[#22c55e] stroke-[3]" />
          </svg>
        </div>

        <div className="flex justify-center gap-2">
          {ranges.map(range => (
            <button
              key={range}
              onClick={() => setActiveRange(range)}
              className={`app-text-label px-4 py-1.5 rounded-full transition-all ${
                activeRange === range 
                  ? 'bg-[#1e293b] !text-white' 
                  : '!text-[#4e617d] hover:!text-white'
              }`}
            >
              {range}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

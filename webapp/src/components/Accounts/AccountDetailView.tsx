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
      {/* Account Header */}
      <div className="flex justify-between items-start">
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#5b96f1] flex items-center justify-center text-white shadow-xl shadow-[#5b96f1]/20">
              <span className={account.icon.length > 2 ? "material-symbols-outlined text-[20px]" : "text-[24px]"}>
                {account.icon}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <span className="app-text-label tabular-nums">{account.maskedNumber}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-white/10" />
                <span className="app-text-data !text-[#8a94a6]">{account.connectionAge}</span>
              </div>
              <h2 className="app-text-title">{account.name}</h2>
            </div>
          </div>
        </div>

        <div className="text-right">
          <div className="bg-[#22c55e]/10 px-3 py-1 rounded-full app-text-label !text-[#22c55e] inline-block mb-3">
             <span className="material-symbols-outlined text-[14px] align-middle mr-1">trending_up</span> 21.00%
          </div>
          <h3 className="app-text-title tabular-nums text-right">{fmt(account.balance)}</h3>
          {account.limit && (
              <p className="app-text-data !text-[#486e9e] text-right">{fmt(account.limit)} limit</p>
          )}
        </div>
      </div>

      {/* Account Large Chart */}
      <div className="relative pt-2">
        <div className="flex justify-center gap-3 mb-6">
          {ranges.map(range => (
            <button
              key={range}
              onClick={() => setActiveRange(range)}
              className={`app-text-label px-4 py-1.5 rounded-full transition-all ${
                activeRange === range 
                  ? 'bg-white !text-black' 
                  : '!text-[#4e617d] hover:text-white'
              }`}
            >
              {range}
            </button>
          ))}
        </div>

        <div className="h-16 relative overflow-visible">
          <svg className="w-full h-full overflow-visible" viewBox="0 0 1000 100" preserveAspectRatio="none">
            <path 
               d={account.detailChartPath} 
               fill="none" 
               stroke="#22c55e" 
               strokeWidth="4" 
               strokeLinecap="round" 
               strokeLinejoin="round" 
               filter="drop-shadow(0 0 8px rgba(34, 197, 94, 0.5))"
            />
            <circle cx="1000" cy="20" r="6" className="fill-[#020914] stroke-[#22c55e] stroke-[4]" />
          </svg>
        </div>
      </div>
    </div>
  );
}

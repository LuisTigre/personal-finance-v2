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
    <div className="p-12 space-y-12">
      {/* Account Header */}
      <div className="flex justify-between items-start">
        <div className="space-y-6">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 rounded-2xl bg-[#5b96f1] flex items-center justify-center text-white shadow-xl shadow-[#5b96f1]/20">
              <span className="material-symbols-outlined text-[36px]">{account.icon}</span>
            </div>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <span className="text-[13px] font-extrabold text-[#486e9e] tabular-nums">{account.maskedNumber}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-white/10" />
                <span className="text-[13px] font-bold text-[#8a94a6]">{account.connectionAge}</span>
              </div>
              <h2 className="text-[42px] font-extrabold text-white tracking-tighter leading-none">{account.name}</h2>
            </div>
          </div>
        </div>

        <div className="text-right">
          <div className="bg-[#22c55e]/10 px-3 py-1 rounded-full text-[12px] font-extrabold text-[#22c55e] inline-block mb-3">
             <span className="material-symbols-outlined text-[14px] align-middle mr-1">trending_up</span> 21.00%
          </div>
          <h3 className="text-[48px] font-extrabold text-white tracking-tighter leading-none">{fmt(account.balance)}</h3>
          {account.limit && (
             <p className="text-[15px] font-bold text-[#486e9e] mt-3">{fmt(account.limit)} limit</p>
          )}
        </div>
      </div>

      {/* Account Large Chart */}
      <div className="relative pt-6">
        <div className="flex justify-center gap-3 mb-12">
          {ranges.map(range => (
            <button
              key={range}
              onClick={() => setActiveRange(range)}
              className={`text-[12px] font-extrabold px-4 py-1.5 rounded-full transition-all ${
                activeRange === range 
                  ? 'bg-white text-black' 
                  : 'text-[#4e617d] hover:text-white'
              }`}
            >
              {range}
            </button>
          ))}
        </div>

        <div className="h-24 relative overflow-visible">
          <svg className="w-full h-full overflow-visible" viewBox="0 0 1000 100" preserveAspectRatio="none">
            <path 
               d="M 0 100 L 800 100 L 950 10 L 1000 10" 
               fill="none" 
               stroke="#22c55e" 
               strokeWidth="4" 
               strokeLinecap="round" 
               strokeLinejoin="round" 
               filter="drop-shadow(0 0 8px rgba(34, 197, 94, 0.5))"
            />
            <circle cx="1000" cy="10" r="6" className="fill-[#020914] stroke-[#22c55e] stroke-[4]" />
          </svg>
        </div>
      </div>
    </div>
  );
}

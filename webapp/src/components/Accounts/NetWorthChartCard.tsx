import React, { useState } from 'react';
import type { AccountSummaryData } from '../../types/accounts';

interface NetWorthChartCardProps {
  data: AccountSummaryData;
}

export default function NetWorthChartCard({ data }: NetWorthChartCardProps) {
  const [activeRange, setActiveRange] = useState('1W');
  const ranges = ['1W', '1M', '3M', 'YTD', '1Y', 'ALL'];

  const fmt = (num: number) => 
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(num);

  return (
    <div className="bg-[#050b14] border border-white/[0.05] rounded-2xl p-6 text-white relative flex flex-col">
      {/* Settings Icon (Benchmark Detail) */}
      <div className="absolute top-5 right-6 text-[#4e617d] hover:text-white transition-colors cursor-pointer">
        <span className="material-symbols-outlined text-[20px]">settings</span>
      </div>

      {/* Summary Header: Assets & Debt */}
      <div className="flex justify-center gap-20 mb-8 mt-2">
        {/* Assets Column */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#5b96f1]" />
            <p className="app-text-label !text-[#a1a1a1]">Assets</p>
          </div>
          <h2 className="app-text-title !text-[20px] mb-2">{fmt(data.assets)}</h2>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full app-text-label bg-[#22c55e]/10 !text-[#22c55e] !font-bold">
            <span className="material-symbols-outlined text-[14px]">north_east</span>
            {data.assetsChange.toFixed(2)}%
          </div>
        </div>

        {/* Debt Column */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ff7e33]" />
            <p className="app-text-label !text-[#a1a1a1]">Debt</p>
          </div>
          <h2 className="app-text-title !text-[20px] mb-2">{fmt(data.debt)}</h2>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full app-text-label bg-[#22c55e]/10 !text-[#22c55e] !font-bold">
            <span className="material-symbols-outlined text-[14px]">south_east</span>
            {data.debtChange.toFixed(2)}%
          </div>
        </div>
      </div>

      {/* Dual line Chart */}
      <div className="w-full h-32 relative mb-6">
        <svg className="w-full h-full overflow-visible" viewBox="0 0 400 120" preserveAspectRatio="none">
          <defs>
            <linearGradient id="assetGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5b96f1" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#5b96f1" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="debtGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff7e33" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#ff7e33" stopOpacity="0" />
            </linearGradient>
          </defs>
          
          {/* Asset Line (Blue) */}
          <path d={`${data.netWorthPath} L 400 120 L 0 120 Z`} fill="url(#assetGrad)" />
          <path d={data.netWorthPath} fill="none" stroke="#5b96f1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="400" cy="40" r="4" className="fill-[#050b14] stroke-[#5b96f1] stroke-[3]" />

          {/* Debt Line (Orange) */}
          <path d={`${data.debtPath} L 400 120 L 0 120 Z`} fill="url(#debtGrad)" opacity="0.5" />
          <path d={data.debtPath} fill="none" stroke="#ff7e33" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="400" cy="110" r="4" className="fill-[#050b14] stroke-[#ff7e33] stroke-[3]" />
        </svg>
      </div>

      {/* Time Selector */}
      <div className="flex justify-center gap-3">
        {ranges.map(range => (
          <button
            key={range}
            onClick={() => setActiveRange(range)}
            className={`app-text-label px-4 py-1.5 rounded-full transition-all ${
              activeRange === range 
                ? 'bg-[#1e293b]/80 text-white shadow-lg shadow-[#000]/40' 
                : '!text-[#4e617d] hover:!text-white'
            }`}
          >
            {range}
          </button>
        ))}
      </div>
    </div>
  );
}

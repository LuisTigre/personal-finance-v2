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
    <div className="bg-[#050b14] border border-white/[0.05] rounded-2xl p-5 text-white relative flex flex-col items-center">
      {/* Settings Icon (Benchmark Detail) */}
      <div className="absolute top-4 right-4 text-[#4e617d] hover:text-white transition-colors cursor-pointer">
        <span className="material-symbols-outlined text-[16px]">settings</span>
      </div>

      {/* Summary Text */}
      <div className="text-center mt-0 mb-4">
        <p className="app-text-label !text-[#486e9e] mb-1">Net worth</p>
        <h2 className="app-text-title !leading-tight mb-1">{fmt(data.totalNetWorth)}</h2>
        <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full app-text-label bg-[#22c55e]/10 !text-[#22c55e]`}>
          <span className="material-symbols-outlined text-[12px]">north_east</span>
          {data.netWorthChange.toFixed(2)}%
        </div>
      </div>

      {/* Chart */}
      <div className="w-full h-20 relative mb-4">
        <svg className="w-full h-full overflow-visible" viewBox="0 0 400 120" preserveAspectRatio="none">
          <defs>
            <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22c55e" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
            </linearGradient>
            <filter id="nwGlow">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>
          <path d={`${data.netWorthPath} L 400 120 L 0 120 Z`} fill="url(#nwGrad)" />
          <path d={data.netWorthPath} fill="none" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" filter="drop-shadow(0 0 6px rgba(34, 197, 94, 0.4))" />
          <circle cx="400" cy="40" r="5" className="fill-[#050b14] stroke-[#22c55e] stroke-[3]" />
        </svg>
      </div>

      {/* Time Selector */}
      <div className="flex gap-2">
        {ranges.map(range => (
          <button
            key={range}
            onClick={() => setActiveRange(range)}
            className={`app-text-label px-3 py-1 rounded-full transition-all ${
              activeRange === range 
                ? 'bg-[#1e293b] text-white shadow-lg shadow-[#000]' 
                : '!text-[#4e617d] hover:!text-[#8a94a6]'
            }`}
          >
            {range}
          </button>
        ))}
      </div>
    </div>
  );
}

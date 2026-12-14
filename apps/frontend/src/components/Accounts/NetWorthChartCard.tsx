import React from 'react';
import type { AccountRange, AccountSummaryData } from '../../types/accounts';
import { formatMoney } from '../../lib/currency';

interface NetWorthChartCardProps {
  data: AccountSummaryData;
  currency: string;
  activeRange: AccountRange;
  onRangeChange: (range: AccountRange) => void;
}

/** The last point of an SVG path ("M 0 10 L 400 35" → 400, 35): where the end dot sits on its line. */
function lastPoint(path: string): { x: number; y: number } {
  const numbers = path.match(/-?\d+(\.\d+)?/g) ?? [];
  if (numbers.length < 2) return { x: 400, y: 60 };
  return { x: Number(numbers[numbers.length - 2]), y: Number(numbers[numbers.length - 1]) };
}

export default function NetWorthChartCard({ data, currency, activeRange, onRangeChange }: NetWorthChartCardProps) {
  const assetEnd = lastPoint(data.netWorthPath);
  const debtEnd = lastPoint(data.debtPath);
  const ranges: AccountRange[] = ['1W', '1M', '3M', 'YTD', '1Y', 'ALL'];

  const fmt = (num: number) => formatMoney(num, currency, { maximumFractionDigits: 0 });

  return (
    <div className="bg-[#050b14] border border-white/[0.05] rounded-2xl px-4 py-6 md:p-6 text-white relative flex flex-col">
      {/* Settings Icon (Benchmark Detail) */}
      <div className="absolute top-4 right-4 sm:top-5 sm:right-6 text-[#4e617d] hover:text-white transition-colors cursor-pointer z-10">
        <span className="material-symbols-outlined text-[20px]">settings</span>
      </div>

      {/* Summary Header: Assets & Debt */}
      <div className="flex justify-center gap-12 sm:gap-20 mb-8 mt-2">
        {/* Assets Column */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#5b96f1]" />
            <p className="app-text-label !text-[#a1a1a1]">Assets</p>
          </div>
          <h2 className="app-text-title !text-[20px] mb-2">{fmt(data.assets)}</h2>
          <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full app-text-label !font-bold ${data.assetsTrend === 'up' ? 'bg-[#22c55e]/10 !text-[#22c55e]' : 'bg-[#ef4444]/10 !text-[#ef4444]'}`}>
            <span className="material-symbols-outlined text-[14px]">{data.assetsTrend === 'up' ? 'north_east' : 'south_east'}</span>
            {Math.abs(data.assetsChange).toFixed(2)}%
          </div>
        </div>

        {/* Debt Column */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ff7e33]" />
            <p className="app-text-label !text-[#a1a1a1]">Debt</p>
          </div>
          <h2 className="app-text-title !text-[20px] mb-2">{fmt(data.debt)}</h2>
          <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full app-text-label !font-bold ${data.debtTrend === 'down' ? 'bg-[#22c55e]/10 !text-[#22c55e]' : 'bg-[#ef4444]/10 !text-[#ef4444]'}`}>
            <span className="material-symbols-outlined text-[14px]">{data.debtTrend === 'down' ? 'south_east' : 'north_east'}</span>
            {Math.abs(data.debtChange).toFixed(2)}%
          </div>
        </div>
      </div>

      {/* Dual line Chart */}
      <div className="w-full h-32 relative mb-6 self-center">
        <svg className="w-full h-full overflow-visible" viewBox="-10 0 420 120" preserveAspectRatio="none">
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
          <circle cx={assetEnd.x} cy={assetEnd.y} r="4" className="fill-[#050b14] stroke-[#5b96f1] stroke-[3]" />

          {/* Debt Line (Orange) */}
          <path d={`${data.debtPath} L 400 120 L 0 120 Z`} fill="url(#debtGrad)" opacity="0.5" />
          <path d={data.debtPath} fill="none" stroke="#ff7e33" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={debtEnd.x} cy={debtEnd.y} r="4" className="fill-[#050b14] stroke-[#ff7e33] stroke-[3]" />
        </svg>
      </div>

      {/* Time Selector */}
      <div className="flex justify-between sm:justify-center sm:gap-3 w-full">
        {ranges.map(range => (
          <button
            key={range}
            onClick={() => onRangeChange(range)}
            className={`app-text-label px-2.5 sm:px-4 py-1.5 rounded-full transition-all text-[11px] sm:text-xs font-bold ${activeRange === range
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

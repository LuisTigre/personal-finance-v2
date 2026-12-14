import React from 'react';
import type { AccountRange, AccountRecord } from '../../types/accounts';
import { formatMoney } from '../../lib/currency';

interface AccountDetailViewProps {
  account: AccountRecord;
  activeRange: AccountRange;
  onRangeChange: (range: AccountRange) => void;
  onBack?: () => void;
  /** Only the chart and range buttons (the sheet shows the name and balance in its header). */
  chartOnly?: boolean;
}

export default function AccountDetailView({ account, activeRange, onRangeChange, onBack, chartOnly = false }: AccountDetailViewProps) {
  const ranges: AccountRange[] = ['1W', '1M', '3M', 'YTD', '1Y', 'ALL'];

  const fmt = (num: number) => formatMoney(num, account.currency);

  return (
    <div className={chartOnly ? 'px-4 pt-4 pb-2' : 'p-8 space-y-8'}>
      {/* Top Row: Icon, Status & Back button */}
      {!chartOnly && (
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-[#5b96f1] flex items-center justify-center text-white shadow-lg overflow-hidden border border-white/10">
            <span className={account.icon.length > 2 ? "material-symbols-outlined text-[18px]" : "text-[20px]"}>
              {account.icon}
            </span>
          </div>
          <div className={`px-3 py-1 rounded-full app-text-label flex items-center gap-1.5 border ${account.trend === 'up' ? 'bg-[#22c55e]/15 !text-[#22c55e] border-[#22c55e]/10' : 'bg-[#ef4444]/15 !text-[#ef4444] border-[#ef4444]/10'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${account.trend === 'up' ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`} />
            {(account.changeAmount ?? 0) >= 0 ? '+' : '−'}{fmt(Math.abs(account.changeAmount ?? 0))}
          </div>
        </div>

        {onBack && (
          <button
            onClick={onBack}
            className="md:hidden p-2 rounded-lg text-[#4e617d] hover:text-white hover:bg-[#1e293b] transition-colors"
            title="Go back"
          >
            <span className="material-symbols-outlined text-[24px]">arrow_back</span>
          </button>
        )}
      </div>

      )}

      {/* Main Row: Title & Balance */}
      {!chartOnly && (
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

      )}

      {/* Account Large Chart Area */}
      <div className={chartOnly ? 'relative pt-2 space-y-5' : 'relative pt-4 space-y-10'}>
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
              stroke={account.trend === 'up' ? '#22c55e' : '#ef4444'} 
               strokeWidth="3.5" 
               strokeLinecap="round" 
               strokeLinejoin="round" 
              filter={account.trend === 'up' ? 'drop-shadow(0 0 8px rgba(34, 197, 94, 0.4))' : 'drop-shadow(0 0 8px rgba(239, 68, 68, 0.4))'}
            />
            <circle cx="1000" cy="20" r="5" className={`fill-[#020914] stroke-[3] ${account.trend === 'up' ? 'stroke-[#22c55e]' : 'stroke-[#ef4444]'}`} />
          </svg>
        </div>

        <div className={`flex justify-center ${chartOnly ? 'gap-1' : 'gap-2'}`}>
          {ranges.map(range => (
            <button
              key={range}
              onClick={() => onRangeChange(range)}
              className={`app-text-label ${chartOnly ? 'px-3' : 'px-4'} py-1.5 rounded-full transition-all ${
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

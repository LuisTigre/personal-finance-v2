import React from 'react';
import { Link } from 'react-router-dom';
import type { CashFlowData } from '../types/dashboard';

interface NetCashFlowCardProps {
  data: CashFlowData;
}

export default function NetCashFlowCard({ data }: NetCashFlowCardProps) {
  const isNegative = data.netValue < 0;
  const isWorse = data.changePercent > 0; // Assuming positive change in spend/net is "worse" for red badge logic if negative
  
  const fmt = (num: number) => 
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);

  const absNet = Math.abs(data.netValue);
  const incomeRatio = (data.income / (data.income + data.spend)) * 100;

  return (
    <div className="bg-[#050b14] border border-white/[0.05] rounded-2xl p-8 text-white flex flex-col h-full">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-[17px] font-bold">Net this month</h3>
        <Link 
          to="/transactions" 
          className="text-[11px] font-extrabold text-[#8a94a6] hover:text-white transition-colors tracking-[1px] uppercase flex items-center gap-1"
        >
          Cash Flow
          <span className="material-symbols-outlined text-[14px]">north_east</span>
        </Link>
      </div>

      {/* Main Value */}
      <div className="text-[32px] font-extrabold mb-4 tabular-nums tracking-tight">
        {data.netValue < 0 ? '-' : ''}{fmt(absNet)}
      </div>

      {/* Comparison Badge */}
      <div className="flex items-center gap-2 mb-8">
        <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[13px] font-extrabold ${isWorse ? 'bg-[#ef4444]/15 text-[#f87171]' : 'bg-[#22c55e]/15 text-[#22c55e]'}`}>
          <span className="material-symbols-outlined text-[16px]">{isWorse ? 'south_east' : 'north_east'}</span>
          {Math.abs(data.changePercent).toFixed(2)}%
        </div>
        <div className="text-[13px] font-medium text-[#4e617d]">
          vs <span className="text-[#22c55e] font-bold">{fmt(data.comparisonValue)}</span> in {data.comparisonPeriod}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 bg-[#3b82f6]/20 rounded-full relative mb-8 overflow-hidden">
        <div 
          className="absolute left-0 top-0 h-full bg-[#3b82f6] rounded-full transition-all duration-700" 
          style={{ width: `${Math.max(8, incomeRatio)}%` }} 
        />
      </div>

      {/* Footer Stats */}
      <div className="mt-auto flex gap-10 pt-2">
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-[#8a94a6]">Income</span>
          <div className="flex items-center gap-2">
             <div className="w-2 h-2 rounded-full bg-[#3b82f6]" />
             <span className="text-[15px] font-bold text-[#22c55e]">{fmt(data.income)}</span>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-[#8a94a6]">Spend</span>
          <div className="flex items-center gap-2">
             <div className="w-2 h-2 rounded-full bg-[#4e617d]" />
             <span className="text-[15px] font-bold text-white">{fmt(data.spend)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

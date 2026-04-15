import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { NetWorthData } from '../types/dashboard';

interface NetWorthCardProps {
  data: NetWorthData;
}

export default function NetWorthCard({ data }: NetWorthCardProps) {
  const [activeRange, setActiveRange] = useState('1M');

  const fmt = (num: number) => 
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(num);

  const ranges = ['1W', '1M', '3M', 'YTD', '1Y', 'ALL'];

  return (
    <div className="bg-[#050b14] border border-white/[0.05] rounded-2xl p-8 text-white flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex justify-end mb-6">
        <Link 
          to="/accounts" 
          className="text-[11px] font-extrabold text-[#8a94a6] hover:text-white transition-colors tracking-[1px] uppercase flex items-center gap-1"
        >
          Accounts
          <span className="material-symbols-outlined text-[14px]">north_east</span>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="flex justify-center gap-12 mb-10 text-center">
        <StatGroup stat={data.assets} fmt={fmt} />
        <StatGroup stat={data.debt} fmt={fmt} />
      </div>

      {/* Chart Stage */}
      <div className="relative h-32 w-full mb-8">
        <svg className="w-full h-full overflow-visible" viewBox="0 0 500 100" preserveAspectRatio="none">
          <defs>
             <filter id="asset-glow" x="-20%" y="-20%" width="140%" height="140%">
               <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="blur" />
               <feComponentTransfer in="blur" result="glow">
                 <feFuncA type="linear" slope="0.3" />
               </feComponentTransfer>
               <feMerge>
                 <feMergeNode in="glow" />
                 <feMergeNode in="SourceGraphic" />
               </feMerge>
             </filter>
             <filter id="debt-glow" x="-20%" y="-20%" width="140%" height="140%">
               <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="blur" />
               <feComponentTransfer in="blur" result="glow">
                 <feFuncA type="linear" slope="0.3" />
               </feComponentTransfer>
               <feMerge>
                 <feMergeNode in="glow" />
                 <feMergeNode in="SourceGraphic" />
               </feMerge>
             </filter>
          </defs>

          {/* Asset Line */}
          <path 
            className="fill-none stroke-[#3b82f6] stroke-[3] stroke-round" 
            d={data.assetPath} 
            filter="url(#asset-glow)"
          />
          <circle cx="490" cy="40" r="4" className="fill-[#050b14] stroke-[#3b82f6] stroke-2" />

          {/* Debt Line */}
          <path 
            className="fill-none stroke-[#ff7e33] stroke-[3] stroke-round" 
            d={data.debtPath} 
            filter="url(#debt-glow)"
          />
          <circle cx="490" cy="85" r="4" className="fill-[#050b14] stroke-[#ff7e33] stroke-2" />
        </svg>
      </div>

      {/* Time Selector */}
      <div className="flex justify-center gap-4 mt-auto">
        {ranges.map(range => (
          <button
            key={range}
            onClick={() => setActiveRange(range)}
            className={`text-[12px] font-bold px-3 py-1.5 rounded-full transition-all ${
              activeRange === range 
                ? 'bg-white/[0.08] text-white shadow-sm shadow-white/10' 
                : 'text-[#4e617d] hover:text-[#8a94a6]'
            }`}
          >
            {range}
          </button>
        ))}
      </div>
    </div>
  );
}

function StatGroup({ stat, fmt }: { stat: any; fmt: (n: number) => string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex items-center gap-2 text-[14px] font-semibold text-white/90">
        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: stat.color }} />
        {stat.label}
      </div>
      <div className="text-[24px] font-extrabold tracking-tight">
        {fmt(stat.value)}
      </div>
      <div className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${stat.trend === 'up' ? 'bg-[#22c55e]/12 text-[#4ade80]' : 'bg-[#ef4444]/12 text-[#f87171]'}`}>
        <span className="material-symbols-outlined text-[13px]">{stat.trend === 'up' ? 'north_east' : 'south_east'}</span>
        {stat.changePercent.toFixed(2)}%
      </div>
    </div>
  );
}

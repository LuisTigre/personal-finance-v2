import React from 'react';
import { useCurrency } from '../../hooks/useCurrency';
import { formatMoney } from '../../lib/currency';

export default function NetCashFlowCard() {
  const { currencyCode, fmt } = useCurrency();
  const zeroLabel = formatMoney(0, currencyCode, { maximumFractionDigits: 0 });
  return (
    <div className="bg-[#050b14] border border-white/[0.05] rounded-2xl p-8 text-white flex flex-col h-full relative overflow-hidden">
      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="app-text-label mb-4 opacity-70">Net income</p>
          <p className="app-text-data !text-[#8a94a6] mb-1 !text-[12px]">Jan 1 - Nov 7 2025</p>
          <h3 className="app-text-title !text-[36px] text-[#22c55e] font-black">{fmt(20133.56)}</h3>
          
          <div className="flex items-center gap-2 mt-3">
            <div className="flex items-center gap-1 h-6 px-2.5 rounded-md app-text-data bg-[#ef4444]/15 text-[#f87171] !text-[11px] font-bold">
              <span className="material-symbols-outlined text-[15px]">trending_down</span>
              14.97%
            </div>
            <span className="app-text-data !text-[#4e617d] !text-[11px]">
              vs <span className="text-[#22c55e] font-semibold">{fmt(23679.21)}</span> in Jan 1 - Nov 7 2024
            </span>
          </div>
        </div>
        
        <button className="flex items-center gap-1.5 text-[11px] font-black text-[#4e617d] hover:text-white transition-all group">
          VIEW MORE
          <span className="material-symbols-outlined text-[16px] transition-transform group-hover:translate-x-0.5">north_east</span>
        </button>
      </div>

      <div className="h-48 flex items-end justify-between relative px-2 mt-auto">
        {/* Background Grid Lines */}
        <div className="absolute inset-0 flex flex-col justify-between py-2 pointer-events-none">
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/[0.1] w-full relative">
            <span className="absolute -left-1 text-[9px] font-bold text-[#4e617d] -translate-y-1/2">{zeroLabel}</span>
          </div>
          <div className="border-t border-white/[0.03] w-full" />
        </div>

        {/* Dashed Benchmark Line (SVG) */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" viewBox="0 0 1000 200" preserveAspectRatio="none">
          <path 
            d="M 0 136 L 90 130 L 181 74 L 272 134 L 363 128 L 454 124 L 545 137 L 636 138 L 727 140 L 818 131 L 909 139 L 1000 140" 
            fill="none" 
            stroke="rgba(255,255,255,0.2)" 
            strokeWidth="1.5" 
            strokeDasharray="6 6"
          />
          {[0, 90, 181, 272, 363, 454, 545, 636, 727, 818, 909, 1000].map((x, i) => {
            const y = [136, 130, 74, 134, 128, 124, 137, 138, 140, 131, 139, 140][i];
            return <circle key={i} cx={x} cy={y} r="2.5" fill="white" className="opacity-30" />;
          })}
        </svg>

        {/* Bars Data */}
        {[
          { m: 'Jan', h: 12, pos: true }, { m: 'Feb', h: 27, pos: true }, { m: 'Mar', h: 20, pos: true },
          { m: 'Apr', h: 15, pos: true }, { m: 'May', h: 32, pos: true }, { m: 'Jun', h: 45, pos: true },
          { m: 'Jul', h: 8, pos: true }, { m: 'Aug', h: 12, pos: false }, { m: 'Sep', h: 18, pos: false },
          { m: 'Oct', h: 25, pos: true }, { m: 'Nov', h: 5, pos: false }, { m: 'Dec', h: 2, pos: true },
        ].map((item, i) => (
          <div key={i} className="group relative flex-1 flex flex-col items-center select-none cursor-pointer">
            <div className="absolute inset-0 -top-4 -bottom-4 bg-white/[0.03] rounded-lg opacity-0 group-hover:opacity-100 transition-opacity mx-0.5" />
            <div 
              className={`relative w-2.5 rounded-sm transition-all duration-300 z-10 ${item.pos ? 'bg-[#22c55e]' : 'bg-[#ef4444]'} hover:w-4`}
              style={{ 
                height: `${item.h}px`, 
                marginBottom: item.pos ? '60px' : 'auto', 
                marginTop: item.pos ? 'auto' : '60px' 
              }} 
            />
            <span className="mt-2 app-text-label !text-[9px] !text-[#4e617d] group-hover:text-white transition-colors">{item.m}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

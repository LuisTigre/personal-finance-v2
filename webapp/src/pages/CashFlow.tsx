import { useState } from 'react';

// ─── Constants & Types ────────────────────────────────────────────────────────
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const YEAR = 2025;

interface MonthData {
  month: string;
  year: number;
  netIncome: number;
  prevYearNet: number;
  spend: number;
  prevYearSpend: number;
  spendBreakdown: { label: string; amount: number; emoji?: string; color: string }[];
  income: number;
}

const DATA: MonthData[] = [
  { 
    month: 'Jan', year: 2025, netIncome: 1200, prevYearNet: 1000, spend: 3500, prevYearSpend: 3200, income: 4700,
    spendBreakdown: [
      { label: 'Food', amount: 800, emoji: '🍔', color: '#ffcc00' },
      { label: 'Donations', amount: 500, emoji: '🤝', color: '#ff4d4d' },
      { label: 'Gym', amount: 150, emoji: '👟', color: '#3399ff' },
    ]
  },
  { 
    month: 'Feb', year: 2025, netIncome: 2779.80, prevYearNet: 2405.11, spend: 4200, prevYearSpend: 3800, income: 6979.80,
    spendBreakdown: [
      { label: 'Food', amount: 712.84, emoji: '🍔', color: '#ffcc00' },
      { label: 'Miscellaneous', amount: 711.71, emoji: '🎨', color: '#8a94a6' },
      { label: 'Donations', amount: 557.15, emoji: '🤝', color: '#ff4d4d' },
      { label: 'Personal Care', amount: 45.00, emoji: '✂️', color: '#ccff33' },
      { label: 'Gym', amount: 26.00, emoji: '👟', color: '#3399ff' },
      { label: 'All other categories...', amount: 5.99, color: '#4e617d' },
    ]
  },
  { 
    month: 'Mar', year: 2025, netIncome: 2058.69, prevYearNet: 16425.52, spend: 2058.69, prevYearSpend: 16425.52, income: 4117.38,
    spendBreakdown: [
      { label: 'Food', amount: 712.84, emoji: '🍔', color: '#ffcc00' },
      { label: 'Miscellaneous', amount: 711.71, emoji: '🎨', color: '#8a94a6' },
      { label: 'Donations', amount: 557.15, emoji: '🤝', color: '#ff4d4d' },
    ]
  },
  { month: 'Apr', year: 2025, netIncome: 1500, prevYearNet: 1400, spend: 3000, prevYearSpend: 2800, income: 4500, spendBreakdown: [] },
  { month: 'May', year: 2025, netIncome: 3200, prevYearNet: 3000, spend: 3100, prevYearSpend: 2900, income: 6300, spendBreakdown: [] },
  { month: 'Jun', year: 2025, netIncome: 4500, prevYearNet: 4000, spend: 2800, prevYearSpend: 2600, income: 7300, spendBreakdown: [] },
  { month: 'Jul', year: 2025, netIncome: 800, prevYearNet: 700,   spend: 4000, prevYearSpend: 3500, income: 4800, spendBreakdown: [] },
  { month: 'Aug', year: 2025, netIncome: -1200, prevYearNet: 500, spend: 5200, prevYearSpend: 4500, income: 4000, spendBreakdown: [] },
  { month: 'Sep', year: 2025, netIncome: -1800, prevYearNet: -200, spend: 5800, prevYearSpend: 5000, income: 4000, spendBreakdown: [] },
  { month: 'Oct', year: 2025, netIncome: 2500, prevYearNet: 2200, spend: 3200, prevYearSpend: 3000, income: 5700, spendBreakdown: [] },
  { month: 'Nov', year: 2025, netIncome: -500, prevYearNet: 100,  spend: 4200, prevYearSpend: 4000, income: 3700, spendBreakdown: [] },
  { month: 'Dec', year: 2025, netIncome: 0, prevYearNet: 0,   spend: 0, prevYearSpend: 0, income: 0, spendBreakdown: [] },
];

const CURR_PERIOD_NET = 20133.56;
const PREV_PERIOD_NET = 23679.21;
const CURR_PERIOD_SPEND = 39181.74;
const PREV_PERIOD_SPEND = 42946.64;

// ─── Helper Functions ─────────────────────────────────────────────────────────
function fmt(num: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);
}

function getPct(curr: number, prev: number) {
  if (prev === 0) return 0;
  return ((curr - prev) / Math.abs(prev)) * 100;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function TrendBadge({ pct, vsValue, vsLabel }: { pct: number; vsValue: number; vsLabel: string }) {
  const isUp = pct > 0;
  return (
    <div className="flex items-center gap-2 mt-2">
      <div className={`flex items-center gap-1 h-6 px-2 rounded-md text-[13px] font-bold ${isUp ? 'bg-green-500/15 text-green-500' : 'bg-red-500/15 text-red-500'}`}>
        <span className="material-symbols-outlined text-[15px]">{isUp ? 'trending_up' : 'trending_down'}</span>
        {Math.abs(pct).toFixed(2)}%
      </div>
      <span className="text-[13px] text-[#4e617d]">
        vs <span className="text-[#22c55e] font-semibold">{fmt(vsValue)}</span> in {vsLabel}
      </span>
    </div>
  );
}

export default function CashFlow() {
  const [hoveredMonth, setHoveredMonth] = useState<MonthData | null>(null);

  const displayMonth = hoveredMonth || {
    month: 'Jan 1 - Nov 7',
    year: 2025,
    netIncome: CURR_PERIOD_NET,
    prevYearNet: PREV_PERIOD_NET,
    spend: CURR_PERIOD_SPEND,
    prevYearSpend: PREV_PERIOD_SPEND,
  } as any;

  return (
    <div className="flex-1 flex flex-col font-manrope overflow-hidden text-white bg-[#010810]">
      
      {/* ── Content ── */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        {/* ── Net Income Card ── */}
        <div className="bg-[#080b14] border border-[#1e293b] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-8">
            <div>
              <p className="text-[11px] font-extrabold text-[#4e617d] uppercase tracking-[1.5px] mb-4">Net income</p>
              <p className="text-[13px] font-bold text-[#8a94a6] mb-1">{displayMonth.month} {displayMonth.year}</p>
              <h3 className={`text-[32px] font-bold ${displayMonth.netIncome >= 0 ? 'text-[#22c55e]' : 'text-[#ef4444]'}`}>
                {fmt(displayMonth.netIncome)}
              </h3>
              <TrendBadge 
                pct={getPct(displayMonth.netIncome, displayMonth.prevYearNet)} 
                vsValue={displayMonth.prevYearNet} 
                vsLabel={`${displayMonth.month} ${displayMonth.year - 1}`} 
              />
            </div>
            <button className="flex items-center gap-1 text-[12px] font-bold text-[#8a94a6] hover:text-white transition-colors">
              VIEW MORE
              <span className="material-symbols-outlined text-[16px]">north_east</span>
            </button>
          </div>

          {/* Chart Area */}
          <div className="h-48 flex items-end justify-between relative px-2">
            {/* Grid lines */}
            <div className="absolute inset-0 flex flex-col justify-between py-2 pointer-events-none">
              <div className="border-t border-white/[0.03] w-full" />
              <div className="border-t border-white/[0.03] w-full" />
              <div className="border-t border-white/[0.03] w-full" />
              <div className="border-t border-white/10 w-full relative">
                <span className="absolute -left-1 text-[10px] text-[#4e617d] -translate-y-1/2">$0</span>
              </div>
              <div className="border-t border-white/[0.03] w-full" />
            </div>

            {/* SVG Trend Line */}
            <svg 
              className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
              viewBox="0 0 1000 200"
              preserveAspectRatio="none"
            >
              <path
                d={DATA.map((m, i) => {
                  const x = (i / (DATA.length - 1)) * 1000;
                  // Map net income to a 200px height. 100 is the $0 baseline.
                  const y = 140 - (m.prevYearNet / 250); 
                  return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                }).join(' ')}
                fill="none"
                stroke="rgba(255,255,255,0.4)"
                strokeWidth="2"
                strokeDasharray="6 6"
              />
              {/* Nodes on the line for more detail */}
              {DATA.map((m, i) => (
                <circle 
                  key={i} 
                  cx={(i / (DATA.length - 1)) * 1000} 
                  cy={140 - (m.prevYearNet / 250)} 
                  r="3" 
                  fill="white" 
                  className="opacity-40" 
                />
              ))}
            </svg>

            {/* Bars */}
            {DATA.map((m, i) => (
              <div 
                key={m.month}
                className="group relative flex-1 flex flex-col items-center select-none cursor-pointer"
                onMouseEnter={() => setHoveredMonth(m)}
                onMouseLeave={() => setHoveredMonth(null)}
              >
                {/* Visual Highlight on hover */}
                <div className={`absolute inset-0 -top-4 -bottom-4 bg-white/[0.03] rounded-lg opacity-0 group-hover:opacity-100 transition-opacity mx-0.5`} />
                
                {/* The Bar */}
                <div 
                  className={`relative w-2.5 rounded-sm transition-all duration-300 z-10
                    ${m.netIncome >= 0 ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}
                    ${hoveredMonth?.month === m.month ? 'w-4 scale-y-105' : 'hover:w-4'}
                  `}
                  style={{
                    height: `${Math.max(2, Math.min(60, Math.abs(m.netIncome) / 100))}px`,
                    marginBottom: m.netIncome >= 0 ? '60px' : 'auto', // Aligned to visual baseline
                    marginTop: m.netIncome < 0 ? '60px' : 'auto',
                  }}
                />

                {/* Date Label */}
                <span className="mt-2 text-[11px] font-bold text-[#4e617d] group-hover:text-white transition-colors">
                  {m.month} '{m.year % 100}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Bottom Row split ── */}
        <div className="grid grid-cols-2 gap-6">
          
          {/* Spend Card */}
          <div className="bg-[#080b14] border border-[#1e293b] rounded-2xl p-6 relative overflow-visible">
            <div className="flex items-center justify-between mb-8">
              <div>
                <p className="text-[11px] font-extrabold text-[#4e617d] uppercase tracking-[1.5px] mb-4">Spend</p>
                <p className="text-[13px] font-bold text-[#8a94a6] mb-1">{displayMonth.month} {displayMonth.year}</p>
                <h3 className="text-[32px] font-bold text-white">
                  {fmt(displayMonth.spend)}
                </h3>
                <TrendBadge 
                  pct={getPct(displayMonth.spend, displayMonth.prevYearSpend)} 
                  vsValue={displayMonth.prevYearSpend} 
                  vsLabel={`${displayMonth.month} ${displayMonth.year - 1}`} 
                />
              </div>
              <button className="flex items-center gap-1 text-[12px] font-bold text-[#8a94a6] hover:text-white transition-colors">
                VIEW MORE
                <span className="material-symbols-outlined text-[16px]">north_east</span>
              </button>
            </div>

            {/* Stacked Chart */}
            <div className="h-40 flex items-end justify-between px-2 relative">
               
               {/* SVG Trend Line for Spend */}
               <svg 
                  className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                  viewBox="0 0 1000 200"
                  preserveAspectRatio="none"
                >
                  <path
                    d={DATA.map((m, i) => {
                      const x = (i / (DATA.length - 1)) * 1000;
                      const y = 160 - (m.prevYearSpend / 100); 
                      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                    }).join(' ')}
                    fill="none"
                    stroke="rgba(255,255,255,0.2)"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
               </svg>

               {DATA.map((m) => (
                 <div key={m.month} className="group flex-1 flex flex-col items-center relative">
                   <div className="flex flex-col-reverse w-4 gap-0.5 z-10">
                      {m.spendBreakdown.map((b, bi) => (
                        <div key={bi} className="rounded-sm" style={{ height: `${b.amount / 50}px`, backgroundColor: b.color }} />
                      ))}
                   </div>
                   <span className="mt-2 text-[10px] font-bold text-[#4e617d]">{m.month}</span>

                   {/* HOVER TOOLTIP */}
                   <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-50 pointer-events-none opacity-0 group-hover:opacity-100 transition-all scale-95 group-hover:scale-100 origin-bottom">
                      <div className="bg-[#0a1425] border border-[#1e293b] rounded-xl shadow-2xl p-4 w-56">
                         <div className="flex justify-between items-center pb-2 mb-2 border-b border-white/10">
                            <span className="text-[12px] font-bold">{m.month} {m.year}</span>
                            <span className="text-[12px] font-bold">{fmt(m.spend)}</span>
                         </div>
                         <div className="space-y-2">
                            {m.spendBreakdown.map((b, bi) => (
                              <div key={bi} className="flex items-center justify-between">
                                 <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: b.color }} />
                                    {b.emoji && <span className="text-[14px]">{b.emoji}</span>}
                                    <span className="text-[12px] font-medium text-[#8a94a6]">{b.label}</span>
                                 </div>
                                 <span className="text-[12px] font-semibold text-white">{fmt(b.amount)}</span>
                              </div>
                            ))}
                         </div>
                      </div>
                   </div>
                 </div>
               ))}
            </div>
          </div>

          {/* Income Card */}
          <div className="bg-[#080b14] border border-[#1e293b] rounded-2xl p-6 relative overflow-hidden">
             <div className="flex items-center justify-between mb-8">
                <div>
                  <p className="text-[11px] font-extrabold text-[#4e617d] uppercase tracking-[1.5px] mb-4">Income</p>
                  <p className="text-[13px] font-bold text-[#8a94a6] mb-1">{displayMonth.month} {displayMonth.year}</p>
                  <h3 className="text-[32px] font-bold text-[#22c55e]">
                    {fmt(displayMonth.income)}
                  </h3>
                </div>
                <button className="flex items-center gap-1 text-[12px] font-bold text-[#8a94a6] hover:text-white transition-colors">
                  VIEW MORE
                  <span className="material-symbols-outlined text-[16px]">north_east</span>
                </button>
             </div>
             
             <div className="h-40 flex items-end justify-between px-2 relative">
                {/* SVG Trend Line for Income */}
                <svg 
                  className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                  viewBox="0 0 1000 200"
                  preserveAspectRatio="none"
                >
                    <path
                      d={DATA.map((m, i) => {
                        const x = (i / (DATA.length - 1)) * 1000;
                        const y = 160 - (m.income / 50); 
                        return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                      }).join(' ')}
                      fill="none"
                      stroke="#22c55e"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                      className="opacity-20"
                    />
                </svg>

                {DATA.map(m => (
                  <div key={m.month} className="flex-1 flex flex-col items-center">
                    <div className="w-2.5 bg-blue-500 rounded-t-sm" style={{ height: `${m.income / 50}px` }} />
                    <span className="mt-2 text-[10px] font-bold text-[#4e617d]">{m.month}</span>
                  </div>
                ))}
             </div>
          </div>

        </div>

      </div>
    </div>
  );
}

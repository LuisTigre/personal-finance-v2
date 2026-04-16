import { useState } from 'react';

// ─── Constants & Types ────────────────────────────────────────────────────────
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const YEAR = 2025;
const NOW_MONTH = 10; // November

interface MonthData {
  month: string;
  year: number;
  netIncome: number;
  prevYearNet: number;
  spend: number;
  prevYearSpend: number;
  spendBreakdown: { label: string; amount: number; emoji?: string; color: string }[];
  income: number;
  prevYearIncome: number;
}

const DATA: MonthData[] = [
  { 
    month: 'Jan', year: 2025, netIncome: 1200, prevYearNet: 1000, spend: 3500, prevYearSpend: 3200, income: 4700, prevYearIncome: 4200,
    spendBreakdown: [
      { label: 'Rent', amount: 1600, color: '#3b82f6' },
      { label: 'Food', amount: 800, emoji: '🍔', color: '#fbbf24' },
      { label: 'Donations', amount: 500, emoji: '🤝', color: '#ff2d55' },
      { label: 'Gym', amount: 152, emoji: '👟', color: '#007aff' },
    ]
  },
  { 
    month: 'Feb', year: 2025, netIncome: 2779.80, prevYearNet: 2405.11, spend: 4200, prevYearSpend: 3800, income: 6979.80, prevYearIncome: 6205.11,
    spendBreakdown: [
      { label: 'Rent', amount: 1600, color: '#3b82f6' },
      { label: 'Insurance', amount: 1200, color: '#ef4444' },
      { label: 'Food', amount: 712.84, emoji: '🍔', color: '#fbbf24' },
      { label: 'Misc', amount: 711.71, emoji: '🎨', color: '#8a94a6' },
    ]
  },
  { 
    month: 'Mar', year: 2025, netIncome: 2058.69, prevYearNet: 18425.52, spend: 2058.69, prevYearSpend: 16425.52, income: 4117.38, prevYearIncome: 18268,
    spendBreakdown: [
      { label: 'Food', amount: 712.84, emoji: '🍔', color: '#fbbf24' },
      { label: 'Misc', amount: 711.71, emoji: '🎨', color: '#8a94a6' },
      { label: 'Donations', amount: 557.15, emoji: '🤝', color: '#ff2d55' },
    ]
  },
  { month: 'Apr', year: 2025, netIncome: 1500, prevYearNet: 1400, spend: 3000, prevYearSpend: 2800, income: 4500, prevYearIncome: 4200, spendBreakdown: [{ label: 'Rent', amount: 1600, color: '#3b82f6' }, { label: 'Food', amount: 1400, color: '#fbbf24' }] },
  { month: 'May', year: 2025, netIncome: 3200, prevYearNet: 3000, spend: 3100, prevYearSpend: 2900, income: 6300, prevYearIncome: 5900, spendBreakdown: [{ label: 'Rent', amount: 1600, color: '#3b82f6' }, { label: 'Food', amount: 1500, color: '#fbbf24' }] },
  { month: 'Jun', year: 2025, netIncome: 4500, prevYearNet: 4000, spend: 2800, prevYearSpend: 2600, income: 7300, prevYearIncome: 6600, spendBreakdown: [{ label: 'Rent', amount: 1600, color: '#3b82f6' }, { label: 'Food', amount: 1200, color: '#fbbf24' }] },
  { month: 'Jul', year: 2025, netIncome: 800, prevYearNet: 700, spend: 4000, prevYearSpend: 3500, income: 4800, prevYearIncome: 4200, spendBreakdown: [{ label: 'Rent', amount: 1600, color: '#3b82f6' }, { label: 'Food', amount: 2400, color: '#fbbf24' }] },
  { month: 'Aug', year: 2025, netIncome: -1200, prevYearNet: 500, spend: 5200, prevYearSpend: 4500, income: 4000, prevYearIncome: 5000, spendBreakdown: [{ label: 'Rent', amount: 1600, color: '#3b82f6' }, { label: 'Travel', amount: 3600, color: '#a855f7' }] },
  { month: 'Sep', year: 2025, netIncome: -1800, prevYearNet: -200, spend: 5800, prevYearSpend: 5000, income: 4000, prevYearIncome: 4800, spendBreakdown: [{ label: 'Rent', amount: 1600, color: '#3b82f6' }, { label: 'Shopping', amount: 4200, color: '#ec4899' }] },
  { month: 'Oct', year: 2025, netIncome: 2500, prevYearNet: 2200, spend: 3200, prevYearSpend: 3000, income: 5700, prevYearIncome: 5200, spendBreakdown: [{ label: 'Rent', amount: 1600, color: '#3b82f6' }, { label: 'Food', amount: 1600, color: '#fbbf24' }] },
  { month: 'Nov', year: 2025, netIncome: -500, prevYearNet: 100, spend: 4200, prevYearSpend: 4000, income: 3700, prevYearIncome: 4100, spendBreakdown: [{ label: 'Rent', amount: 1600, color: '#3b82f6' }, { label: 'Health', amount: 2600, color: '#22c55e' }] },
  { month: 'Dec', year: 2025, netIncome: 0, prevYearNet: 0, spend: 0, prevYearSpend: 0, income: 0, prevYearIncome: 0, spendBreakdown: [] },
];

const CURR_PERIOD_NET = 20133.56;
const PREV_PERIOD_NET = 23679.21;
const CURR_PERIOD_SPEND = 39181.74;
const PREV_PERIOD_SPEND = 42946.64;
const CURR_PERIOD_INCOME = 59315.30;
const PREV_PERIOD_INCOME = 66625.85;

// ─── Helper Functions ─────────────────────────────────────────────────────────
function fmt(num: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);
}

function getPct(curr: number, prev: number) {
  if (prev === 0) return 0;
  return ((curr - prev) / Math.abs(prev)) * 100;
}

// ─── Reusable High-Fidelity Chart Building Blocks ─────────────────────────────

function ChartFrame({ 
  title, 
  value, 
  pct, 
  vsValue, 
  vsLabel, 
  yAxisLabels, 
  children,
  className = "",
  valueColor = "text-white"
}: { 
  title: string; 
  value: number; 
  pct?: number; 
  vsValue?: number; 
  vsLabel?: string; 
  yAxisLabels: string[];
  children: React.ReactNode;
  className?: string;
  valueColor?: string;
}) {
  return (
    <div className={`bg-[#080b14] border border-[#1e293b] rounded-2xl p-4 md:p-5 relative overflow-visible ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 relative z-0">
        <div>
          <p className="app-text-label !text-[#a1a1a1] mb-1 !text-[10px] uppercase tracking-wider">{title}</p>
          <div className="flex flex-col md:flex-row md:items-baseline gap-2">
            <h3 className={`app-text-title font-black ${valueColor} text-[20px] md:text-[24px] lg:text-[28px] leading-none`}>
              {fmt(value)}
            </h3>
            <p className="app-text-data !text-[#4e617d] !text-[10px] uppercase font-bold">Jan 1 - Nov 7 2025</p>
          </div>
          {pct !== undefined && vsValue !== undefined && (
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <div className={`flex items-center gap-1 h-5 px-1.5 rounded-md app-text-data !text-[9px] font-black ${pct > 0 ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                <span className="material-symbols-outlined text-[12px]">{pct > 0 ? 'trending_up' : 'trending_down'}</span>
                {Math.abs(pct).toFixed(2)}%
              </div>
              <span className="app-text-data !text-[#4e617d] !text-[9px] whitespace-nowrap">
                vs <span className="text-[#a1a1a1] font-semibold">{fmt(vsValue)}</span> in {vsLabel}
              </span>
            </div>
          )}
        </div>
        <button className="flex items-center self-start sm:self-center gap-1.5 text-[9px] font-black text-[#4e617d] hover:text-white transition-all group shrink-0">
          VIEW MORE
          <span className="material-symbols-outlined text-[13px] transition-transform group-hover:translate-x-0.5">north_east</span>
        </button>
      </div>

      <div className="h-28 md:h-32 lg:h-36 flex relative mt-2 z-50">
        {/* Y-Axis Rails */}
        <div className="absolute left-0 top-0 bottom-0 flex flex-col justify-between py-1 pointer-events-none z-10">
          {yAxisLabels.map((lbl, idx) => (
             <span key={idx} className="app-text-data !text-[#4e617d] !text-[8px] md:text-[9px] font-bold">{lbl}</span>
          ))}
        </div>

        {/* Grid lines */}
        <div className="absolute inset-0 flex flex-col justify-between py-2 pointer-events-none ml-8">
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/10 w-full relative">
            <span className="absolute -left-1 text-[9px] font-black text-[#4e617d] -translate-y-1/2">$0</span>
          </div>
          <div className="border-t border-white/[0.03] w-full" />
        </div>

        <div className="flex-1 ml-8 flex items-end justify-between relative px-2">
          {children}
        </div>
      </div>
    </div>
  );
}

function NowIndicator({ monthIdx }: { monthIdx: number }) {
  if (monthIdx !== NOW_MONTH) return null;
  return (
    <div className="absolute top-[-20px] bottom-0 w-[1px] border-l border-dashed border-white/20 flex flex-col items-center pointer-events-none z-20">
      <div className="bg-[#1e293b] text-[9px] font-black px-1.5 py-0.5 rounded border border-white/10 text-[#a1a1a1] mb-1">Now</div>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function CashFlow() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const activeIdx = hoveredIdx !== null ? hoveredIdx : NOW_MONTH;
  const activeData = DATA[activeIdx];

  return (
    <div className="flex-1 flex flex-col font-manrope overflow-hidden text-white bg-[#010810]">
      <div className="flex-1 overflow-y-auto p-4 md:p-6 max-w-[1600px] mx-auto w-full space-y-4">
        
        {/* ── Net Income Card ── */}
        <ChartFrame
          title="Net income"
          value={hoveredIdx !== null ? activeData.netIncome : CURR_PERIOD_NET}
          pct={getPct(activeData.netIncome, activeData.prevYearNet)}
          vsValue={activeData.prevYearNet}
          vsLabel={`${activeData.month} ${activeData.year - 1}`}
          yAxisLabels={['$10K', '$5K', '', '$0', '-$13K']}
          valueColor="text-[#22c55e]"
        >
          {/* Trend Line (SVG) */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" viewBox="0 0 1000 200" preserveAspectRatio="none">
            <path 
              d={DATA.map((m, i) => `${i === 0 ? 'M' : 'L'} ${(i / (DATA.length - 1)) * 1000} ${140 - (m.prevYearNet / 150)}`).join(' ')}
              fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" strokeDasharray="6 6"
            />
          </svg>

          {DATA.map((m, i) => (
            <div 
              key={i} 
              className="group relative flex-1 flex flex-col items-center select-none cursor-pointer"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <div className={`absolute inset-0 -top-2 -bottom-2 bg-white/[0.03] rounded-lg transition-opacity mx-0.5 ${activeIdx === i ? 'opacity-100' : 'opacity-0'}`} />
              <NowIndicator monthIdx={i} />
              <div 
                className={`relative w-2 rounded-sm transition-all duration-300 z-10 ${m.netIncome >= 0 ? 'bg-[#22c55e]' : 'bg-[#ef4444]'} ${activeIdx === i ? 'w-4 scale-y-105' : 'hover:w-4'}`}
                style={{ height: `${Math.max(2, Math.min(60, Math.abs(m.netIncome) / 60))}px`, marginBottom: m.netIncome >= 0 ? '40px' : 'auto', marginTop: m.netIncome < 0 ? '40px' : 'auto' }} 
              />
              <span className={`mt-1.5 app-text-label !text-[8.5px] !tracking-wider transition-colors ${activeIdx === i ? 'text-white' : 'text-[#4e617d]'}`}>{m.month}</span>
            </div>
          ))}
        </ChartFrame>

        {/* ── Spend & Income Split ── */}
        <div className="grid grid-cols-2 gap-4 md:gap-6 lg:gap-8">
          
          {/* Spend Card (Stacked) */}
          <ChartFrame
            title="Spend"
            value={hoveredIdx !== null ? activeData.spend : CURR_PERIOD_SPEND}
            pct={getPct(activeData.spend, activeData.prevYearSpend)}
            vsValue={activeData.prevYearSpend}
            vsLabel={`${activeData.month} ${activeData.year - 1}`}
            yAxisLabels={['$20K', '$10K', '$5K', '$0', '-$736']}
          >
             <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" viewBox="0 0 1000 200" preserveAspectRatio="none">
                <path 
                  d={DATA.map((m, i) => `${i === 0 ? 'M' : 'L'} ${(i / (DATA.length - 1)) * 1000} ${160 - (m.prevYearSpend / 100)}`).join(' ')}
                  fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="1.5" strokeDasharray="6 6"
                />
             </svg>

             {DATA.map((m, i) => (
                <div 
                  key={i} 
                  className="group relative flex-1 flex flex-col items-center select-none cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <div className={`absolute inset-0 -top-4 -bottom-4 bg-white/[0.03] rounded-lg transition-opacity mx-0.5 ${activeIdx === i ? 'opacity-100' : 'opacity-0'}`} />
                  <NowIndicator monthIdx={i} />
                  {/* HIGH-FIDELITY HOVER TOOLTIP */}
                    <div 
                      className={`
                        absolute left-1/2 -translate-x-1/2 bottom-full mb-4 z-[100] pointer-events-none transition-all duration-200 origin-bottom
                        ${activeIdx === i ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}
                      `}
                    >
                    <div className="bg-[#0a1425] border border-[#1e293b] rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] p-5 w-64">
                       <div className="flex justify-between items-center mb-4">
                          <span className="text-[13px] font-black text-white">{m.month} {m.year}</span>
                          <span className="text-[13px] font-black text-white">{fmt(m.spend)}</span>
                       </div>
                       
                       <div className="h-[1px] bg-white/[0.08] w-full mb-4" />
                       
                       <div className="space-y-3">
                          {m.spendBreakdown.map((b, bi) => (
                            <div key={bi} className="flex items-center justify-between group/item">
                               <div className="flex items-center gap-2.5">
                                  <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: b.color }} />
                                  {b.emoji && <span className="text-[14px]">{b.emoji}</span>}
                                  <span className="text-[12px] font-bold text-[#8a94a6] group-hover/item:text-white transition-colors">{b.label}</span>
                               </div>
                               <span className="text-[12px] font-black text-white/90">{fmt(b.amount)}</span>
                            </div>
                          ))}
                          {m.spendBreakdown.length > 0 && (
                             <div className="flex items-center justify-between pt-1 opacity-60">
                                <div className="flex items-center gap-2.5">
                                   <div className="w-1.5 h-1.5 rounded-full bg-[#4e617d]" />
                                   <span className="text-[12px] font-bold text-[#8a94a6]">All other categories...</span>
                                </div>
                                <span className="text-[12px] font-black text-white/90">$0.00</span>
                             </div>
                          )}
                       </div>
                    </div>
                    {/* Tooltip Anchor Arrow */}
                    <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-[#1e293b] mx-auto" />
                  </div>
                  <div className="flex flex-col-reverse w-2.5 gap-0.5 z-10 transition-all" style={{ marginBottom: '40px' }}>
                    {m.spendBreakdown.map((b, bi) => (
                      <div key={bi} className="rounded-sm" style={{ height: `${Math.max(1, b.amount / 120)}px`, backgroundColor: b.color }} />
                    ))}
                  </div>
                  <span className={`mt-2 app-text-label !text-[9px] transition-colors ${activeIdx === i ? 'text-white' : 'text-[#4e617d]'}`}>{m.month}</span>
                </div>
             ))}
          </ChartFrame>

          {/* Income Card */}
          <ChartFrame
            title="Income"
            value={hoveredIdx !== null ? activeData.income : CURR_PERIOD_INCOME}
            pct={getPct(activeData.income, activeData.prevYearIncome)}
            vsValue={activeData.prevYearIncome}
            vsLabel={`${activeData.month} ${activeData.year - 1}`}
            yAxisLabels={['$30K', '$15K', '$5K', '$0', '']}
            valueColor="text-[#22c55e]"
          >
             <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" viewBox="0 0 1000 200" preserveAspectRatio="none">
                <path 
                  d={DATA.map((m, i) => `${i === 0 ? 'M' : 'L'} ${(i / (DATA.length - 1)) * 1000} ${160 - (m.prevYearIncome / 150)}`).join(' ')}
                  fill="none" stroke="#22c55e" strokeWidth="1.5" strokeDasharray="4 4" className="opacity-10"
                />
             </svg>

             {DATA.map((m, i) => (
                <div 
                  key={i} 
                  className="group relative flex-1 flex flex-col items-center select-none cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <div className={`absolute inset-0 -top-4 -bottom-4 bg-white/[0.03] rounded-lg transition-opacity mx-0.5 ${activeIdx === i ? 'opacity-100' : 'opacity-0'}`} />
                  <NowIndicator monthIdx={i} />
                  <div 
                    className={`relative w-2 rounded-sm bg-[#3b82f6] transition-all z-10 ${activeIdx === i ? 'w-4 scale-y-105' : 'hover:w-4'}`}
                    style={{ height: `${Math.min(60, m.income / 150)}px`, marginBottom: '40px' }} 
                  />
                  <span className={`mt-2 app-text-label !text-[9px] transition-colors ${activeIdx === i ? 'text-white' : 'text-[#4e617d]'}`}>{m.month}</span>
                </div>
             ))}
          </ChartFrame>

        </div>

      </div>
    </div>
  );
}

import PanelDivider from '../components/PanelDivider';
import TransactionsReviewWidget from '../components/TransactionsReviewWidget';

// ─── Constants & Types ────────────────────────────────────────────────────────
const TOP_CATEGORIES = [
  { label: 'Food & Drink', spent: 368, budget: 500, emoji: '🍕', color: '#f97316' },
  { label: 'Restaurants', spent: 84, budget: 200, emoji: '🍔', color: '#22c55e' },
  { label: 'Groceries', spent: 263, budget: 250, emoji: '🥑', color: '#ef4444' },
  { label: 'Coffee', spent: 21, budget: 50, emoji: '☕', color: '#22c55e' },
  { label: 'Necessities', spent: 645, budget: 1000, emoji: '🏠', color: '#f97316' },
];

function fmt(num: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(num);
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SpendingChart() {
  return (
    <div className="relative h-48 w-full mt-8">
       <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          {/* Reference Dashed Line */}
          <path d="M 0 70 L 100 40" stroke="white" strokeWidth="1" strokeDasharray="5 5" strokeOpacity="0.1" fill="none" />
          
          {/* Main Spending Line - Multi-color Path Simulation */}
          <path 
            d="M 0 85 L 15 80 L 20 70 L 30 82 L 35 72 L 45 75 L 55 65 L 65 80 L 75 60 L 80 65 L 90 40 L 98 42" 
            fill="none" 
            stroke="#22c55e" 
            strokeWidth="3" 
            strokeLinecap="round" 
            strokeLinejoin="round"
          />
          {/* Terminal node */}
          <circle cx="98" cy="42" r="2.5" fill="#22c55e" stroke="white" strokeWidth="1.5" />
       </svg>
       
       <div className="absolute bottom-12 right-4 bg-[#22c55e]/15 border border-[#22c55e]/30 px-3 py-1 rounded-md">
          <span className="text-[11px] font-extrabold text-[#22c55e]">$100 under</span>
       </div>
    </div>
  );
}

function CategoryRow({ cat }: { cat: typeof TOP_CATEGORIES[0] }) {
  const pct = Math.min(100, (cat.spent / cat.budget) * 100);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 flex items-center justify-center rounded bg-white/[0.03] text-[12px]">{cat.emoji}</div>
          <span className="text-[13px] font-bold text-white/50">{cat.label}</span>
          <span className="text-[13px] font-extrabold text-white ml-2">{fmt(cat.spent)}</span>
        </div>
        <span className="text-[13px] font-bold text-white/30">{fmt(cat.budget)}</span>
      </div>
      <div className="h-2 bg-white/[0.03] rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: cat.color }} />
      </div>
    </div>
  );
}

export default function Dashboard() {
  return (
    <div className="flex-1 overflow-y-auto px-10 py-10 bg-[#010810] font-manrope">
      <div className="max-w-[1400px] mx-auto space-y-8">
        
        {/* TOP ROW: Spending & Net Worth */}
        <div className="grid grid-cols-12 gap-8">
          
          {/* Monthly Spending */}
          <div className="col-span-12 lg:col-span-7 bg-[#080b14] border border-[#1e293b] rounded-2xl p-8">
            <div className="flex justify-between items-center mb-10">
               <h3 className="text-[18px] font-extrabold text-white">Monthly spending</h3>
               <button className="flex items-center gap-1.5 text-[13px] font-bold text-[#8a94a6] hover:text-white transition-colors">
                  Transactions
                  <span className="material-symbols-outlined text-[18px]">chevron_right</span>
               </button>
            </div>
            
            <div className="text-center">
               <div className="text-[36px] font-extrabold text-white tracking-tight">$1,000 spent</div>
               <div className="text-[14px] font-bold text-[#4e617d] mt-1">$500 spent last month</div>
            </div>

            <SpendingChart />
          </div>

          {/* Net Worth */}
          <div className="col-span-12 lg:col-span-5 bg-[#080b14] border border-[#1e293b] rounded-2xl p-8 flex flex-col">
            <div className="flex justify-between items-center mb-10">
               <h3 className="text-[18px] font-extrabold text-white">Net worth</h3>
               <button className="flex items-center gap-1.5 text-[13px] font-bold text-[#8a94a6] hover:text-white transition-colors">
                  Accounts
                  <span className="material-symbols-outlined text-[18px]">chevron_right</span>
               </button>
            </div>

            <div className="grid grid-cols-2 gap-8 mb-12">
               <div>
                  <div className="flex items-center gap-2 mb-2">
                     <span className="w-2 h-2 rounded-full bg-[#007aff]" />
                     <span className="text-[11px] font-extrabold text-[#4e617d] uppercase tracking-[1px]">Assets</span>
                  </div>
                  <div className="text-[32px] font-extrabold text-white tracking-tight">$100,000</div>
                  <div className="inline-flex items-center gap-1 mt-2 px-2 py-0.5 rounded-full bg-[#22c55e]/10 text-[11px] font-extrabold text-[#22c55e]">
                     <span className="material-symbols-outlined text-[14px]">north</span>
                     32%
                  </div>
               </div>
               <div>
                  <div className="flex items-center gap-2 mb-2">
                     <span className="w-2 h-2 rounded-full bg-[#f97316]" />
                     <span className="text-[11px] font-extrabold text-[#4e617d] uppercase tracking-[1px]">Debts</span>
                  </div>
                  <div className="text-[32px] font-extrabold text-white tracking-tight">$5,000</div>
                  <div className="inline-flex items-center gap-1 mt-2 px-2 py-0.5 rounded-full bg-[#ef4444]/10 text-[11px] font-extrabold text-[#ef4444]">
                     <span className="material-symbols-outlined text-[14px]">south</span>
                     16%
                  </div>
               </div>
            </div>

            <div className="space-y-8 flex-1">
               <div className="relative">
                  <div className="h-2.5 bg-white/[0.03] rounded-full overflow-hidden">
                     <div className="h-full bg-[#007aff] rounded-full w-full" />
                  </div>
                  <div className="absolute right-[-4px] top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-white bg-[#007aff] shadow-lg shadow-[#007aff]/30" />
               </div>
               <div className="relative">
                  <div className="h-2.5 bg-white/[0.03] rounded-full overflow-hidden">
                     <div className="h-full bg-[#f97316] rounded-full w-full" />
                  </div>
                  <div className="absolute right-[-4px] top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-white bg-[#f97316] shadow-lg shadow-[#f97316]/30" />
               </div>
            </div>

            <div className="mt-auto flex justify-center gap-6 pt-10 border-t border-white/[0.03]">
               {['1W', '1M', '3M', 'YTD', '1Y', 'ALL'].map(t => (
                 <button 
                  key={t}
                  className={`text-[11px] font-extrabold tracking-[1px] px-3 py-1.5 rounded-lg transition-all ${t === 'YTD' ? 'bg-[#1e293b] text-white' : 'text-[#4e617d] hover:text-white'}`}
                 >
                   {t}
                 </button>
               ))}
            </div>
          </div>
        </div>

        {/* MIDDLE ROW: Reviews & Categories */}
        <div className="grid grid-cols-12 gap-8">
           <div className="col-span-12 lg:col-span-7 bg-[#080b14] border border-[#1e293b] rounded-2xl p-8">
              <div className="flex justify-between items-center mb-10">
                 <h3 className="text-[18px] font-extrabold text-white">Transactions to review</h3>
                 <button className="flex items-center gap-1.5 text-[13px] font-bold text-[#8a94a6] hover:text-white transition-colors">
                    View all
                    <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                 </button>
              </div>
              <TransactionsReviewWidget />
              <div className="mt-10 pt-6 border-t border-white/[0.03] flex justify-end">
                 <button className="h-11 px-8 rounded-xl bg-white/[0.06] hover:bg-white/10 text-[14px] font-extrabold text-white transition-all">
                    Mark 6 as reviewed
                 </button>
              </div>
           </div>

           <div className="col-span-12 lg:col-span-5 flex flex-col gap-8">
              <div className="bg-[#080b14] border border-[#1e293b] rounded-2xl p-8 flex-1">
                 <div className="flex justify-between items-center mb-10">
                    <h3 className="text-[18px] font-extrabold text-white">Top categories</h3>
                    <button className="flex items-center gap-1.5 text-[13px] font-bold text-[#8a94a6] hover:text-white transition-colors">
                       Categories
                       <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                    </button>
                 </div>
                 <div className="space-y-6">
                    {TOP_CATEGORIES.map(cat => (
                       <CategoryRow key={cat.label} cat={cat} />
                    ))}
                 </div>
              </div>

              <div className="bg-[#080b14] border border-[#1e293b] rounded-2xl p-8 h-[160px]">
                 <div className="flex justify-between items-center">
                    <h3 className="text-[18px] font-extrabold text-white">Next two weeks</h3>
                    <button className="flex items-center gap-1.5 text-[13px] font-bold text-[#8a94a6] hover:text-white transition-colors">
                       Recurrings
                       <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                    </button>
                 </div>
              </div>
           </div>
        </div>

      </div>
    </div>
  );
}


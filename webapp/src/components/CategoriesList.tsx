import { useState } from 'react';

export interface Category {
  id: string;
  emoji: string;
  label: string;
  spent: number;
  budget: number;
  color: string;
}

function fmt(num: number) {
  return new Intl.NumberFormat('en-US', { 
    style: 'currency', 
    currency: 'USD', 
    maximumFractionDigits: (num % 1 === 0 ? 0 : 2) 
  }).format(num);
}

function ProgressBar({ spent, budget, color }: { spent: number; budget: number; color: string }) {
  if (budget <= 0) return <div className="flex-1 h-[6px] bg-[#151d29] rounded-full" />;
  const pct = Math.min(100, (spent / budget) * 100);
  const isFullOrOver = spent >= budget;
  
  return (
    <div className={`flex-1 h-[8px] rounded-full relative transition-all duration-300 ${isFullOrOver ? 'bg-transparent border-[1.5px]' : 'bg-[#151d29]'}`}
         style={{ borderColor: isFullOrOver ? color : 'transparent' }}
         title={`${Math.round(pct)}% used`}>
      {!isFullOrOver && (
        <div 
          className="absolute inset-y-0 left-0 transition-all duration-700 ease-out rounded-full"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      )}
      {isFullOrOver && spent > budget && (
         <div 
            className="absolute inset-y-0 left-0 rounded-full"
            style={{ width: '70%', backgroundColor: color, opacity: 0.15 }}
         />
      )}
    </div>
  );
}

function SegmentDonut({ categories, totalBudget }: { categories: Category[]; totalBudget: number }) {
  const categoriesWithSpend = categories.filter(c => c.spent > 0);
  let currentOffset = 0;
  const radius = 40;
  const circumference = 2 * Math.PI * radius; 

  return (
    <div className="relative w-40 h-40">
       <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="white" strokeWidth="10" strokeOpacity="0.05" />
          {categoriesWithSpend.map(cat => {
            const pct = (cat.spent / totalBudget);
            const dashArray = `${pct * circumference} ${circumference}`;
            const dashOffset = -currentOffset;
            currentOffset += pct * circumference;
            return (
              <circle 
                key={cat.id}
                cx="50" cy="50" r={radius}
                fill="none"
                stroke={cat.color}
                strokeWidth="12"
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                className="transition-all duration-1000"
              />
            );
          })}
       </svg>
    </div>
  );
}

interface CategoriesListProps {
  categories: Category[];
  selectedCategoryId: string | null;
  onSelect: (id: string | null) => void;
  onEdit: (cat: Category) => void;
  totalSpent: number;
  totalBudget: number;
}

export default function CategoriesList({ 
  categories, 
  selectedCategoryId, 
  onSelect, 
  onEdit, 
  totalSpent, 
  totalBudget 
}: CategoriesListProps) {
  const [search, setSearch] = useState('');

  return (
    <div className="w-full flex flex-col overflow-hidden bg-[#010810]/50 h-full">
      
      {/* ── Header Area ── */}
      <div className="flex-shrink-0 px-6 pt-6 pb-2 border-b border-white/[0.03]">
        <div className="flex items-center justify-between mb-6">
           <h2 className="text-[20px] font-extrabold text-white">Categories</h2>
           <div className="flex items-center gap-2">
              <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/5 text-[11px] font-extrabold text-[#486e9e] hover:text-white transition-colors">
                 <span className="material-symbols-outlined text-[18px]">repartition</span>
                 Rebalance
              </button>
              <button className="p-2 rounded-lg bg-white/[0.03] border border-white/5 text-[#486e9e] hover:text-white transition-colors">
                 <span className="material-symbols-outlined text-[18px]">add</span>
              </button>
           </div>
        </div>

        <div className="flex items-center gap-4 mb-4">
           <div className="flex-1 h-10 rounded-xl bg-white/[0.03] border border-white/5 flex items-center px-4 gap-3 focus-within:border-[#5b96f1] transition-all group shadow-inner">
              <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-focus-within:text-[#5b96f1]">search</span>
              <input 
                type="text" 
                placeholder="Search categories..." 
                className="bg-transparent border-none p-0 flex-1 text-[13px] font-bold text-white placeholder-[#2d3b4f] focus:ring-0"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
           </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {/* Category Summary Aggregated Block */}
        <div className="px-6 py-6">
          <div className="bg-[#050b14] border border-white/5 rounded-2xl p-8 flex items-center justify-between">
            <div className="flex-1">
               <div className="text-[38px] font-extrabold text-white mb-2 tracking-tighter">${Math.round(totalSpent)}</div>
               <div className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[2px]">spent in Nov</div>
            </div>
            
            <SegmentDonut categories={categories} totalBudget={totalBudget} />

            <div className="flex-1 text-right">
               <div className="text-[38px] font-extrabold text-white mb-2 tracking-tighter">${Math.round(totalBudget)}</div>
               <div className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[2px]">total budget</div>
            </div>
          </div>
        </div>

      {/* Regular Categories Sidebar List */}
      <div className="flex-1">
        <div className="flex items-center px-6 py-4 border-b border-white/[0.03] sticky top-0 bg-[#010810] z-20">
           <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1px] w-52">
             <span className="material-symbols-outlined text-[18px]">expand_more</span>
             Regular Categories
           </div>
           <div className="w-20 text-right text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1px] shrink-0">Spent</div>
           <div className="flex-1 mx-8 text-center text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">Progress</div>
           <div className="w-20 text-right text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1px] shrink-0">Budget</div>
        </div>
        
        <div className="pb-32">
           <div 
             className={`group flex items-center px-6 py-3.5 cursor-pointer border-b border-white/[0.01] transition-all border-l-2 ${!selectedCategoryId ? 'bg-white/[0.06] border-[#5b96f1]' : 'hover:bg-white/[0.03] border-transparent'}`}
             onClick={() => onSelect(null)}
           >
              <div className="w-52 shrink-0 flex items-center gap-3 ml-6">
                 <div className="w-2 h-2 rounded-full bg-white/40" />
                 <span className="text-[14px] font-bold">All Regular Categories</span>
              </div>
           </div>

           {categories
             .filter(cat => cat.label.toLowerCase().includes(search.toLowerCase()))
             .map(cat => (
              <div 
                key={cat.id}
                className={`group flex items-center px-6 py-4 cursor-pointer border-b border-white/[0.01] transition-all border-l-2 ${selectedCategoryId === cat.id ? 'bg-white/[0.06] border-[#5b96f1]' : 'hover:bg-white/[0.03] border-transparent'}`}
                onClick={() => onSelect(cat.id)}
              >
                <div className="flex items-center gap-3 w-52 shrink-0">
                  <div className="w-6 h-6 flex items-center justify-center shrink-0">
                     <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cat.color }} />
                  </div>
                  <span 
                    className="text-[16px] transition-transform hover:scale-125 cursor-pointer"
                    onClick={(e) => { e.stopPropagation(); onEdit(cat); }}
                  >
                    {cat.emoji}
                  </span>
                  <span className="text-[15px] font-bold text-white group-hover:text-[#5b96f1] transition-colors">{cat.label}</span>
                </div>
                <div className="w-20 text-right shrink-0 font-bold text-white text-[15px] group-hover:text-[#5b96f1] transition-colors">{fmt(cat.spent)}</div>
                <div className="flex-1 mx-8 min-w-[120px]"><ProgressBar spent={cat.spent} budget={cat.budget} color={cat.color} /></div>
                <div className="w-20 text-right shrink-0 font-bold text-white text-[15px] group-hover:text-white transition-colors">{fmt(cat.budget)}</div>
              </div>
           ))}
        </div>
      </div>
      </div>
    </div>
  );
}

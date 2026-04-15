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
      

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {/* Category Summary Aggregated Block */}
        <div 
          className="px-6 py-2 cursor-pointer group"
          onClick={() => onSelect(null)}
        >
          <div className="bg-[#050b14]/50 border border-white/5 rounded-xl p-5 flex items-center justify-between group-hover:bg-white/[0.02] transition-colors">
            <div className="flex-1">
               <div className="text-[28px] font-extrabold text-white mb-1 tracking-tighter leading-none">
                  ${Math.round(totalSpent).toLocaleString()}
               </div>
               <div className="text-[12px] font-bold text-[#4a5568] lowercase">spent in Nov</div>
            </div>
            
            <div className="scale-60 -mx-6 shrink-0">
               <SegmentDonut categories={categories} totalBudget={totalBudget} />
            </div>

            <div className="flex-1 text-right">
               <div className="text-[28px] font-extrabold text-white mb-1 tracking-tighter leading-none">
                  ${Math.round(totalBudget).toLocaleString()}
               </div>
               <div className="text-[12px] font-bold text-[#4a5568] lowercase">total budget</div>
            </div>
          </div>
        </div>

      {/* Regular Categories Sidebar List */}
      <div className="flex-1">
        <div 
          className="flex items-center px-6 py-2 border-b border-white/[0.03] sticky top-0 bg-[#010810] z-20 cursor-pointer hover:bg-white/[0.02] transition-colors"
          onClick={() => onSelect(null)}
        >
           <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1px] w-52">
             <span className="material-symbols-outlined text-[18px]">expand_more</span>
             Regular Categories
           </div>
           <div className="w-20 text-right text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1px] shrink-0">Spent</div>
           <div className="flex-1 mx-8 text-center text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">Progress</div>
           <div className="w-20 text-right text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1px] shrink-0">Budget</div>
        </div>
        
        <div className="pb-32">

          {categories
             .filter(cat => cat.label.toLowerCase().includes(search.toLowerCase()))
             .map(cat => (
              <div 
                key={cat.id}
                className={`table-row-condensed border-l-4 ${selectedCategoryId === cat.id ? 'is-selected' : ''}`}
                onClick={() => onSelect(cat.id)}
              >
                <div className="flex items-center gap-3 w-52 shrink-0">
                  <div className="w-4 h-4 flex items-center justify-center shrink-0">
                     <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cat.color }} />
                  </div>
                  <span 
                    className="text-[13px] transition-transform hover:scale-125 cursor-pointer"
                    onClick={(e) => { e.stopPropagation(); onEdit(cat); }}
                  >
                    {cat.emoji}
                  </span>
                  <span className="table-text-primary ml-1">{cat.label}</span>
                </div>
                <div className="w-20 text-right shrink-0 table-text-amount !w-20 !text-[13px]">{fmt(cat.spent)}</div>
                <div className="flex-1 mx-8 min-w-[120px]"><ProgressBar spent={cat.spent} budget={cat.budget} color={cat.color} /></div>
                <div className="w-20 text-right shrink-0 table-text-amount !w-20 !text-[13px] !text-white/60">{fmt(cat.budget)}</div>
              </div>
           ))}
        </div>
      </div>
      </div>
    </div>
  );
}

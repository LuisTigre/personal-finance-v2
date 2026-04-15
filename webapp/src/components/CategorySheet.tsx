import { useState, useEffect } from 'react';
import type { Category } from './CategoriesList';
import type { Transaction as SharedTransaction, TransactionGroup } from '../data/transactions';
import CategoryHistoryRow from './CategoryHistoryRow';

interface LegacyTransaction {
  id: string;
  date: string;
  merchant: string;
  amount: number;
  category: string;
}

interface MonthlySpend {
  month: string;
  spent: number;
}

interface CategorySheetProps {
  category: Category | null;
  monthlySpend: MonthlySpend[];
  transactions: LegacyTransaction[];
  totalSpent: number;
  categories: Category[];
  onSave?: (updated: Category) => void;
  isEditing?: boolean;
  saveTrigger?: number;
}

// Mock category transactions in shared format for CategoryHistoryRow, matched to Benchmark Date Groups
const CATEGORY_TRANSACTIONS: TransactionGroup[] = [
  {
    dateLabel: 'NOVEMBER 2025',
    items: [
      { id: 'ct1', merchant: 'Chipotle Mexican Grill', account: 'Chase Sapphire', category: 'FOOD', categoryEmoji: '🍔', categoryClass: 'bg-cat-food/15 text-cat-food', amount: '$69.99', date: 'Nov 5', income: false },
    ],
  },
  {
    dateLabel: 'OCTOBER 2025',
    items: [
      { id: 'ct2', merchant: 'Florencia Pizza', account: 'Freedom Unlimited®', category: 'FOOD', categoryEmoji: '🍔', categoryClass: 'bg-cat-food/15 text-cat-food', amount: '$115.99', date: 'Oct 10', income: false },
    ],
  },
  {
    dateLabel: 'NOVEMBER 2024',
    items: [
      { id: 'ct3', merchant: 'AMC Theatres', account: 'SoFi Checking', category: 'ENTERTAINMENT', categoryEmoji: '🍿', categoryClass: 'bg-cat-subs/15 text-cat-subs', amount: '$22.80', date: 'Nov 2', income: false },
    ],
  },
  {
    dateLabel: 'OCTOBER 2024',
    items: [
      { id: 'ct4', merchant: 'H&m', account: 'Freedom Unlimited®', category: 'SHOPPING', categoryEmoji: '🛍️', categoryClass: 'bg-cat-shops/15 text-cat-shops', amount: '$37.77', date: 'Oct 8', income: false },
    ],
  },
  {
    dateLabel: 'OCTOBER 2023',
    items: [
      { id: 'ct5', merchant: 'Uniqlo Prince St', account: 'SoFi Checking', category: 'SHOPPING', categoryEmoji: '🛍️', categoryClass: 'bg-cat-shops/15 text-cat-shops', amount: '$94.30', date: 'Oct 7', income: false },
    ],
  },
];

const EMOJIS = ['🏆', '🍔', '🏋️', '🎆', '🚗', '💳', '🎋', '🎁', '🎮', '🕹️', '✂️', '💼', '☂️', '🏖️', '✈️', '🎨', '🎸', '👟', '🍕', '☕', '🏠', '🛒', '🚲'];

function fmt(num: number) {
  return new Intl.NumberFormat('en-US', { 
    style: 'currency', 
    currency: 'USD', 
    maximumFractionDigits: (num % 1 === 0 ? 0 : 2) 
  }).format(num);
}

export default function CategorySheet({ 
  category, 
  monthlySpend, 
  transactions, 
  totalSpent,
  categories,
  onSave,
  isEditing = false,
  saveTrigger = 0
}: CategorySheetProps) {
  const [edited, setEdited] = useState<Category | null>(null);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [budgetMode, setBudgetMode] = useState('Same budget for all months');
  const [isBudgetModeOpen, setIsBudgetModeOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'All' | 'Unreviewed' | 'Income'>('All');

  // Sync edited state when category changes
  useEffect(() => {
    if (category) {
      setEdited({ ...category });
    } else {
      setEdited(null);
    }
  }, [category]);

  // Close dropdowns when exiting edit mode
  useEffect(() => {
    if (!isEditing) {
      setIsEmojiPickerOpen(false);
      setIsBudgetModeOpen(false);
    }
  }, [isEditing]);

  // Listen for save trigger from parent
  useEffect(() => {
    if (saveTrigger > 0 && edited && onSave) {
      onSave(edited);
    }
  }, [saveTrigger]);

  return (
    <div className="flex-1 flex flex-col overflow-y-auto overflow-x-hidden no-scrollbar bg-[#020914]/30 relative">

      <div className="px-8 py-8 flex flex-col gap-10">
         
         {/* ── IDENTITY SECTION (DYNAMIC EDIT) ── */}
         <div className="flex justify-between items-start">
            <div className="space-y-6 flex-1 pr-12">
              <div className="flex items-center gap-6">
                 {category ? (
                    <div className="flex-1 flex items-center gap-6">
                       <div className="relative group">
                          <button 
                            disabled={!isEditing}
                            className={`w-16 h-16 rounded-2xl flex items-center justify-center text-[38px] transition-all ${isEditing ? 'bg-[#5b96f1]/10 border border-[#5b96f1]/30 hover:bg-[#5b96f1]/20 scale-105 active:scale-95' : 'bg-white/[0.03] border border-white/5'}`}
                            onClick={() => setIsEmojiPickerOpen(!isEmojiPickerOpen)}
                          >
                            {edited?.emoji || category.emoji}
                          </button>
                          
                          {isEditing && isEmojiPickerOpen && (
                            <div className="absolute left-0 top-full mt-4 z-[60] w-[320px] bg-[#0d1b32] border border-white/10 rounded-2xl shadow-3xl p-6 grid grid-cols-6 gap-2 animate-in fade-in zoom-in-95">
                              {EMOJIS.map(e => (
                                <button 
                                  key={e} 
                                  className={`w-10 h-10 flex items-center justify-center text-[22px] rounded-lg hover:bg-white/10 transition-all ${edited?.emoji === e ? 'bg-white/10' : ''}`} 
                                  onClick={() => {
                                    setEdited(prev => prev ? { ...prev, emoji: e } : null);
                                    setIsEmojiPickerOpen(false);
                                  }}
                                >
                                  {e}
                                </button>
                              ))}
                            </div>
                          )}
                       </div>

                       <div className="flex-1 min-w-0 flex items-center gap-4">
                           {isEditing ? (
                             <input 
                               type="text"
                               value={edited?.label || ''}
                               onChange={(e) => setEdited(prev => prev ? { ...prev, label: e.target.value } : null)}
                               className="bg-transparent border-none p-0 text-[18px] font-extrabold text-white focus:ring-0 focus:outline-none w-full tracking-tighter"
                               autoFocus
                             />
                          ) : (
                             <h2 className="text-[22px] font-extrabold text-white tracking-tight leading-none truncate">{category.label}</h2>
                          )}
                       </div>
                    </div>
                 ) : (
                    <h2 className="text-[22px] font-extrabold text-white tracking-tight">All Regular Categories</h2>
                 )}
              </div>
              {!category && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {categories.filter(c => c.spent > 0).slice(0, 4).map(c => (
                    <div key={c.id} className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.05] border border-white/5 text-[10px] font-extrabold text-[#486e9e] tracking-[1px] uppercase">
                      <span>{c.emoji}</span> {c.label}
                    </div>
                  ))}
                  <div className="px-3 py-1 rounded-full bg-white/[0.05] border border-white/5 text-[10px] font-extrabold text-[#5b96f1] tracking-[1px] uppercase">+{Math.max(0, categories.length - 4)}</div>
                </div>
              )}
            </div>

            <div className="text-right">
               {/* ── BUDGET MODE DROPDOWN ── */}
               {category && (
                 <div className="relative inline-block mb-3">
                   <button 
                     disabled={!isEditing}
                     onClick={() => setIsBudgetModeOpen(!isBudgetModeOpen)}
                     className={`flex items-center gap-1 text-[11px] font-bold transition-all ${isEditing ? 'text-white hover:text-[#5b96f1] cursor-pointer' : 'text-[#486e9e]'}`}
                   >
                     Budget for all months
                     <span className="material-symbols-outlined text-[14px]">expand_more</span>
                   </button>

                   {isEditing && isBudgetModeOpen && (
                     <div className="absolute right-0 top-full mt-2 bg-[#0d1b32] border border-white/10 rounded-xl shadow-2xl overflow-hidden min-w-[240px] z-[60]">
                       {['Same budget for all months', 'Different budgets per month'].map(opt => (
                         <button 
                           key={opt}
                           onClick={() => { setBudgetMode(opt); setIsBudgetModeOpen(false); }}
                           className={`w-full text-left px-4 py-3 text-[12px] font-bold transition-all border-b border-white/[0.03] last:border-0 ${budgetMode === opt ? 'text-white bg-white/[0.05]' : 'text-[#8a94a6] hover:bg-white/5 hover:text-white'}`}
                         >
                           {opt}
                         </button>
                       ))}
                     </div>
                   )}
                 </div>
               )}

               {/* Budget amount */}
               {isEditing ? (
                  <div className="flex items-center justify-end group">
                    <span className="text-[18px] font-bold text-[#486e9e] mr-1 transition-colors group-focus-within:text-[#5b96f1]">$</span>
                    <input 
                       type="number"
                       value={edited?.budget || 0}
                       onChange={(e) => setEdited(prev => prev ? { ...prev, budget: Number(e.target.value) } : null)}
                       className="bg-transparent border-none p-0 text-right text-[28px] font-extrabold text-white focus:ring-0 w-28 tracking-tighter tabular-nums"
                    />
                  </div>
                ) : (
                    <h4 className="text-[28px] font-extrabold text-white tracking-tighter leading-none">{category ? fmt(category.spent) : fmt(totalSpent)}</h4>
                )}
                <p className="text-[12px] font-bold text-[#486e9e] mt-1">{category ? `${fmt((isEditing ? (edited?.budget || 0) : category.budget) - category.spent)} left` : `$1,363.72 left`}</p>
            </div>
         </div>

         <div className="h-px bg-white/[0.03]" />

         {/* spending bar chart */}
         <div className="relative">
            <div className="flex justify-between items-center mb-6">
               <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#ef4444]" />
                  <span className="text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">Historical Spending Analysis</span>
               </div>
               <button className="flex items-center gap-1 px-3 py-1 rounded bg-white/[0.03] border border-white/5 text-[11px] font-extrabold text-[#486e9e]">
                  Every item <span className="material-symbols-outlined text-[16px]">expand_more</span>
               </button>
            </div>
            <div className="h-52 flex flex-col justify-end relative">
              {/* The Horizontal Threshold Line (Exact Gradient) */}
              <div 
                className="absolute top-1/2 left-0 right-0 h-px z-10" 
                style={{ background: 'linear-gradient(to right, transparent, rgba(255,255,255,0.2) 10%, rgba(255,255,255,0.2) 90%, transparent)' }}
              />
              
              {/* The Threshold Badge (Triangle Tip) */}
              <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center z-20">
                 <div className="w-0 h-0 border-y-[8px] border-y-transparent border-r-[8px] border-r-[#dae1e7]" />
                 <div className="bg-[#dae1e7] h-8 px-3 flex items-center justify-center text-[12px] font-extrabold text-[#1a202c] rounded-r-md tabular-nums shadow-lg">
                    {category ? fmt(isEditing ? (edited?.budget || 0) : category.budget) : '$200.00'}
                 </div>
              </div>

              {/* Bars Wrapper (Space-Between) */}
              <div className="flex items-end justify-between h-36 z-0 px-1 mb-4">
                {monthlySpend.map((m, i) => {
                  const threshold = category ? (isEditing ? (edited?.budget || 0) : category.budget) : 200;
                  const isOver = m.spent > threshold;
                  // Scale relative to threshold * 2 or 400
                  const barHeight = Math.max(4, Math.min(100, (m.spent / (threshold * 1.5 || 400)) * 100));
                  
                  return (
                    <div key={i} className="flex flex-col items-center group relative h-full justify-end">
                       <div 
                         className={`w-2 rounded-full transition-all duration-500 ${isOver ? 'bg-[#ff1744]' : 'bg-[#00c853]'} ${m.spent < threshold * 0.1 ? 'opacity-40' : ''}`} 
                         style={{ height: `${barHeight}%` }} 
                       />
                    </div>
                  );
                })}
              </div>

              {/* Labels Wrapper */}
              <div className="flex justify-between px-1">
                {monthlySpend.map((m, i) => {
                  const isCurrent = i === monthlySpend.length - 2;
                  return (
                    <span key={i} className={`text-[10px] font-bold text-center w-2 ${isCurrent ? 'text-white' : 'text-[#4a5568]'} uppercase`}>
                      {m.month}
                    </span>
                  );
                })}
              </div>
            </div>
         </div>

         <div className="h-px bg-white/[0.03]" />

         {/* Metrics Grid */}
         <section>
            <div className="flex items-center gap-2 mb-4 px-4">
               <h4 className="text-[15px] font-extrabold text-white">Key metrics</h4>
               <span className="material-symbols-outlined text-[16px] text-[#486e9e]/50 cursor-help">help</span>
            </div>
            <div className="space-y-0 text-[#8a94a6]">
                <div className="flex items-center px-6 py-2 text-[10px] font-extrabold text-[#486e9e]/60 uppercase tracking-[1.5px] border-b border-white/[0.03] mb-1">
                   <span className="w-20">Year</span>
                   <span className="flex-1 text-right">Spent per year</span>
                   <span className="w-32 text-right">Avg monthly spend</span>
                </div>
                {[
                   { year: '2025', spent: '$31,310.87', avg: '$205.60' },
                   { year: '2024', spent: '$28,455.12', avg: '$177.20' },
                   { year: '2023', spent: '$12,980.40', avg: '$13.71' },
                ].map(row => (
                   <div key={row.year} className="flex h-10 items-center px-6 rounded-lg hover:bg-white/[0.02] border-b border-white/[0.01] transition-all group">
                      <div className="w-20 text-[13px] font-bold text-white/40 group-hover:text-white transition-colors">{row.year}</div>
                      <div className="flex-1 text-right text-[13px] font-extrabold text-white/90 group-hover:text-white tabular-nums">{row.spent}</div>
                      <div className="w-32 text-right text-[13px] font-extrabold text-[#5b96f1] group-hover:text-[#6da2f3] tabular-nums">{row.avg}</div>
                   </div>
                ))}
            </div>
         </section>

         <div className="h-px bg-white/[0.03] my-12" />

         {/* Bottom Content Area */}
         <section className="pb-20">
            <div className="flex items-center justify-between mb-6 px-6">
               <h4 className="text-[18px] font-extrabold text-white">Transactions</h4>
               <button className="text-[13px] font-bold text-[#5b96f1] hover:text-white transition-colors">View all</button>
            </div>

            {/* Search & Filter Header (Inside Sheet) */}
            <div className="flex items-center gap-4 mb-8 px-6">
               <div className="flex-1 h-10 rounded-xl bg-white/[0.03] border border-white/5 flex items-center px-4 gap-3 focus-within:border-[#5b96f1] transition-all group shadow-inner">
                  <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-focus-within:text-[#5b96f1]">search</span>
                  <input 
                    type="text" 
                    placeholder="Search..." 
                    className="bg-transparent border-none p-0 flex-1 text-[13px] font-bold text-white placeholder-[#2d3b4f] focus:ring-0"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
               </div>
               
               <div className="flex items-center p-1 rounded-xl bg-white/[0.02] border border-white/[0.03]">
                  {['All', 'Unreviewed', 'Income'].map((f) => (
                    <button
                      key={f}
                      onClick={() => setFilter(f as any)}
                      className={`px-3 h-8 rounded-lg text-[10px] font-extrabold uppercase tracking-[1px] transition-all ${filter === f ? 'bg-[#5b96f1] text-white shadow-lg shadow-[#5b96f1]/20' : 'text-[#486e9e] hover:text-white'}`}
                    >
                      {f}
                    </button>
                  ))}
               </div>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar relative">
              {CATEGORY_TRANSACTIONS.map(group => {
                const filteredItems = group.items.filter(tx => {
                  const matchesSearch = tx.merchant.toLowerCase().includes(search.toLowerCase());
                  const matchesStatus = filter === 'All' 
                    || (filter === 'Unreviewed' && tx.account.includes('Chase')) 
                    || (filter === 'Income' && tx.income);
                  return (category ? (tx.category === category.id) : true) && matchesSearch && matchesStatus;
                });

                if (filteredItems.length === 0) return null;

                return (
                  <div key={group.dateLabel}>
                    <div className="sticky top-0 z-20 bg-[#010810]/90 backdrop-blur-md px-6 py-4">
                      <span className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[2px]">
                        {group.dateLabel}
                      </span>
                    </div>
                    <div className="px-3">
                      {filteredItems.map(tx => (
                        <CategoryHistoryRow key={tx.id} tx={tx} />
                      ))}
                    </div>
                  </div>
                );
              })}
              <div className="h-32" />
            </div>
         </section>
      </div>
    </div>
  );
}

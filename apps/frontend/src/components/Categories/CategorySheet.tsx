import { useState, useEffect, useMemo, useRef } from 'react';
import type { Category } from './CategoriesList';
import type { Transaction as SharedTransaction, TransactionGroup } from '../../data/transactions';
import CategoryHistoryRow from './CategoryHistoryRow';
import { useHeaderActions, useHeaderSetters } from '../../contexts/HeaderActionsContext';
import { formatMoney, normalizeCurrency } from '../../lib/currency';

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
  overviewType?: 'expense' | 'income';
  overviewTarget?: number;
  onSave?: (updated: Category) => void;
  isEditing?: boolean;
  saveTrigger?: number;
  currencyCode?: string;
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

function fmt(num: number, currencyCode: string) {
  return formatMoney(num, currencyCode, {
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  });
}

type YearlyMetricRow = {
  year: string;
  spent: string;
  earned: string;
  avgMonthlySpent: string;
  avgMonthlyEarned: string;
};

function buildYearlyMetricRows(baseAmount: number, isIncomeCategory: boolean, currencyCode: string): YearlyMetricRow[] {
  const safeBase = Math.max(0, baseAmount);
  const yearlyScales = [1, 0.92, 0.84];
  const years = ['2025', '2024', '2023'];

  return years.map((year, idx) => {
    const annualAnchor = safeBase * 12 * yearlyScales[idx];
    const annualEarned = isIncomeCategory ? annualAnchor : annualAnchor * 1.65;
    const annualSpent = isIncomeCategory ? annualEarned * 0.28 : annualAnchor;

    return {
      year,
      spent: fmt(annualSpent, currencyCode),
      earned: fmt(annualEarned, currencyCode),
      avgMonthlySpent: fmt(annualSpent / 12, currencyCode),
      avgMonthlyEarned: fmt(annualEarned / 12, currencyCode),
    };
  });
}

export default function CategorySheet({ 
  category, 
  monthlySpend, 
  transactions, 
  totalSpent,
  categories,
  overviewType = 'expense',
  overviewTarget = 0,
  onSave,
  isEditing = false,
  saveTrigger = 0,
  currencyCode = 'PLN'
}: CategorySheetProps) {
  const [edited, setEdited] = useState<Category | null>(null);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [budgetMode, setBudgetMode] = useState('Same budget for all months');
  const [isBudgetModeOpen, setIsBudgetModeOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'All' | 'Unreviewed' | 'Income'>('All');
  const [isRebalanceOpen, setIsRebalanceOpen] = useState(false);
  const [rebalanceValue, setRebalanceValue] = useState(0);
  const [isThresholdEditing, setIsThresholdEditing] = useState(false);
  const [thresholdInput, setThresholdInput] = useState('');
  const [isDraggingThreshold, setIsDraggingThreshold] = useState(false);
  const thresholdChartRef = useRef<HTMLDivElement | null>(null);
  const thresholdClickTimerRef = useRef<number | null>(null);
  const didDragThresholdRef = useRef(false);

  const isIncomeCategory = category?.categoryType === 'INCOME';
  const isIncomeContext = isIncomeCategory || (!category && overviewType === 'income');
  const metricBaseAmount = category
    ? (isEditing ? (edited?.spent ?? category.spent) : category.spent)
    : totalSpent;
  const summaryAmount = category ? (isEditing ? (edited?.spent || 0) : category.spent) : totalSpent;
  const summaryTarget = category ? (isEditing ? (edited?.budget || 0) : category.budget) : overviewTarget;
  const remainingToTarget = Math.max(0, summaryTarget - summaryAmount);
  const overTarget = Math.max(0, summaryAmount - summaryTarget);
  const yearlyMetricRows = buildYearlyMetricRows(metricBaseAmount, Boolean(isIncomeContext), currencyCode);
  const currencySymbol = new Intl.NumberFormat('en', {
    style: 'currency',
    currency: normalizeCurrency(currencyCode),
  }).formatToParts(0).find((part) => part.type === 'currency')?.value ?? normalizeCurrency(currencyCode);
  const chartThreshold = category ? (isEditing ? (edited?.budget ?? category.budget) : category.budget) : 200;

  const barValues = useMemo(() => {
    return monthlySpend.map((m) => (category ? (category.spent / 2 + m.spent / 4) : m.spent));
  }, [category, monthlySpend]);

  const chartDomainMax = useMemo(() => {
    const maxBar = Math.max(...barValues, 1);
    return Math.max(maxBar, chartThreshold, 1) * 1.1;
  }, [barValues, chartThreshold]);

  const isAnyBarOverThreshold = useMemo(() => {
    return barValues.some((value) => value > chartThreshold);
  }, [barValues, chartThreshold]);

  const thresholdLinePercent = Math.max(0, Math.min(100, 100 - (chartThreshold / chartDomainMax) * 100));
  const thresholdAccent = isAnyBarOverThreshold ? '#22c55e' : '#dae1e7';

  const setBudgetFromClientY = (clientY: number) => {
    if (!category || !isEditing || !thresholdChartRef.current) return;

    const rect = thresholdChartRef.current.getBoundingClientRect();
    const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
    const ratioFromBottom = 1 - y / rect.height;
    const nextBudget = Math.max(0, Math.round(ratioFromBottom * chartDomainMax));

    setEdited((prev) => (prev ? { ...prev, budget: nextBudget } : prev));
    setThresholdInput(String(nextBudget));
  };

  const applyThresholdInput = () => {
    if (!category || !isEditing) {
      setIsThresholdEditing(false);
      return;
    }

    const parsed = Number(thresholdInput);
    if (Number.isFinite(parsed)) {
      const bounded = Math.max(0, Math.round(parsed));
      setEdited((prev) => (prev ? { ...prev, budget: bounded } : prev));
    }

    setIsThresholdEditing(false);
  };

  const commitBudgetFromThreshold = () => {
    if (!category || !isEditing || !edited || !onSave) return;
    onSave({ ...edited, budget: chartThreshold });
  };

  const { setOnRebalance } = useHeaderSetters();

  // Initialize rebalance value when opening
  useEffect(() => {
    if (isRebalanceOpen && category) {
      setRebalanceValue(category.budget);
    }
  }, [isRebalanceOpen, category]);

  // Register rebalance action
  useEffect(() => {
    setOnRebalance(() => {
      setIsRebalanceOpen(prev => !prev);
    });
    return () => setOnRebalance(undefined);
  }, [setOnRebalance]);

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
      setIsThresholdEditing(false);
      setIsDraggingThreshold(false);
    }
  }, [isEditing]);

  useEffect(() => {
    setThresholdInput(String(Math.max(0, Math.round(chartThreshold))));
  }, [chartThreshold]);

  useEffect(() => {
    return () => {
      if (thresholdClickTimerRef.current !== null) {
        window.clearTimeout(thresholdClickTimerRef.current);
      }
    };
  }, []);

  // Listen for save trigger from parent
  useEffect(() => {
    if (saveTrigger > 0 && edited && onSave) {
      onSave(edited);
    }
  }, [saveTrigger]);

  return (
    <div className="flex-1 flex flex-col overflow-y-auto overflow-x-hidden no-scrollbar bg-[#020914]/30 relative">

      <div className="px-6 py-6 flex flex-col gap-6">
         
         {/* ── IDENTITY SECTION (DYNAMIC EDIT) ── */}
         <div className="flex justify-between items-start">
            <div className="space-y-6 flex-1 pr-12">
                   {category ? (
                      <div className="flex-1 flex items-center gap-4">
                        <div className="flex items-center gap-3">
                           {/* Small green dot indicator from benchmark */}
                           <div className="w-1.5 h-1.5 rounded-full bg-[#22c55e] shadow-[0_0_8px_rgba(34,197,94,0.4)]" />
                           
                           <div className="relative group">
                              <button 
                                disabled={!isEditing}
                                className={`w-10 h-10 rounded-xl flex items-center justify-center text-[22px] transition-all ${isEditing ? 'bg-[#5b96f1]/10 border border-[#5b96f1]/30 hover:bg-[#5b96f1]/20 scale-105' : 'bg-transparent'}`}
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
                        </div>
 
                        <div className="flex-1 min-w-0">
                           {isEditing ? (
                              <input 
                                type="text"
                                value={edited?.label || ''}
                                onChange={(e) => setEdited(prev => prev ? { ...prev, label: e.target.value } : null)}
                                className="bg-transparent border-none p-0 text-[24px] font-extrabold text-white focus:ring-0 focus:outline-none w-full tracking-tighter"
                                autoFocus
                              />
                           ) : (
                              <h3 className="text-[28px] font-extrabold text-white tracking-tighter truncate leading-tight">
                                {category.label}
                              </h3>
                           )}
                        </div>
                     </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                       {/* Colorful Badges for Overview */}
                       <div className="flex flex-wrap gap-2">
                          {categories.filter(c => c.spent > 0).slice(0, 3).map((c, i) => (
                             <div 
                                key={c.id} 
                                className="flex items-center gap-2 px-3 py-1 rounded-full border text-[10px] font-extrabold tracking-wider uppercase"
                                style={{ 
                                   backgroundColor: `${c.color}15`, 
                                   borderColor: `${c.color}40`, 
                                   color: c.color 
                                }}
                             >
                                <span className="opacity-70">{i === 0 ? '5' : i === 1 ? '2' : c.emoji}</span>
                                <span>{c.label}</span>
                             </div>
                          ))}
                          <div className="px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[10px] font-extrabold text-[#486e9e] tracking-wider">
                             +{Math.max(0, categories.length - 3)}
                          </div>
                       </div>
                       <h3 className="text-[32px] font-extrabold text-white tracking-tighter leading-tight">
                         {isIncomeContext ? 'All income categories' : 'All regular categories'}
                       </h3>
                    </div>
                  )}
            </div>

            <div className="text-right space-y-3">
               {/* Spent Summary Data match Image benchmarks */}
               <div className="space-y-0.5">
                  <p className="text-[14px] font-bold text-white tracking-tight">{isIncomeContext ? 'Earned in Nov' : 'Spent in Nov'}</p>
                  <h4 className="text-[28px] font-extrabold text-white tracking-tighter leading-tight tabular-nums whitespace-nowrap">
                    {fmt(summaryAmount, currencyCode)}
                  </h4>
                  {isIncomeContext ? (
                    <p className="text-[13px] font-bold text-[#86efac] opacity-90 tabular-nums whitespace-nowrap">
                      {summaryTarget > 0
                        ? (remainingToTarget > 0
                            ? `${fmt(remainingToTarget, currencyCode)} to target`
                            : `Target reached +${fmt(overTarget, currencyCode)}`)
                        : 'No target set'}
                    </p>
                  ) : (
                    <p className="text-[13px] font-bold text-[#486e9e] opacity-80 tabular-nums">
                      {fmt(category ? ((isEditing ? (edited?.budget || 0) : category.budget) - category.spent) : (0), currencyCode)} left
                    </p>
                  )}
               </div>
            </div>
         </div>

         <div className="h-px bg-white/[0.03]" />

         {/* spending bar chart */}
         <div className="relative">
            <div className="flex justify-between items-center mb-4">
               <div className="flex items-center gap-2">
              <span className={`w-1.5 h-1.5 rounded-full ${isIncomeContext ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`} />
              <span className="text-[9px] font-extrabold text-[#486e9e]/80 uppercase tracking-[1px]">{isIncomeContext ? 'Historical Earnings Analysis' : 'Historical Spending Analysis'}</span>
               </div>
               <button className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.03] border border-white/5 text-[9px] font-extrabold text-[#486e9e]">
                  Every item <span className="material-symbols-outlined text-[14px]">expand_more</span>
               </button>
            </div>
            <div className="h-40 flex flex-col justify-end relative" ref={thresholdChartRef}>
              {/* The Horizontal Threshold Line (Exact Gradient) */}
              <div 
                className="absolute left-0 right-0 h-px z-10 transition-colors duration-300" 
                style={{
                  top: `${thresholdLinePercent}%`,
                  background: `linear-gradient(to right, transparent, ${isAnyBarOverThreshold ? 'rgba(34,197,94,0.9)' : 'rgba(255,255,255,0.2)'} 10%, ${isAnyBarOverThreshold ? 'rgba(34,197,94,0.9)' : 'rgba(255,255,255,0.2)'} 90%, transparent)`
                }}
              />
              
              {/* The Threshold Badge (Triangle Tip) */}
              <div
                className={`absolute right-4 -translate-y-1/2 flex items-center z-20 ${category && isEditing ? 'cursor-ns-resize' : ''} ${isDraggingThreshold ? 'scale-[1.02]' : ''}`}
                style={{ top: `${thresholdLinePercent}%` }}
                title={category && isEditing ? 'Drag to adjust budget, click to save budget, double-click to type a value' : undefined}
                onClick={() => {
                  if (!category || !isEditing || isThresholdEditing || isDraggingThreshold) return;
                  if (didDragThresholdRef.current) {
                    didDragThresholdRef.current = false;
                    return;
                  }
                  if (thresholdClickTimerRef.current !== null) {
                    window.clearTimeout(thresholdClickTimerRef.current);
                  }
                  thresholdClickTimerRef.current = window.setTimeout(() => {
                    commitBudgetFromThreshold();
                    thresholdClickTimerRef.current = null;
                  }, 220);
                }}
                onPointerDown={(event) => {
                  if (!category || !isEditing || event.button !== 0) return;
                  event.preventDefault();
                  didDragThresholdRef.current = false;
                  setIsDraggingThreshold(true);
                  (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId);
                  setBudgetFromClientY(event.clientY);
                }}
                onPointerMove={(event) => {
                  if (!isDraggingThreshold) return;
                  didDragThresholdRef.current = true;
                  setBudgetFromClientY(event.clientY);
                }}
                onPointerUp={(event) => {
                  if (!isDraggingThreshold) return;
                  setIsDraggingThreshold(false);
                  (event.currentTarget as HTMLDivElement).releasePointerCapture(event.pointerId);
                }}
                onDoubleClick={() => {
                  if (!category || !isEditing) return;
                  if (thresholdClickTimerRef.current !== null) {
                    window.clearTimeout(thresholdClickTimerRef.current);
                    thresholdClickTimerRef.current = null;
                  }
                  setThresholdInput(String(Math.max(0, Math.round(chartThreshold))));
                  setIsThresholdEditing(true);
                }}
              >
                 <div className="w-0 h-0 border-y-[8px] border-y-transparent border-r-[8px] transition-colors duration-300" style={{ borderRightColor: thresholdAccent }} />
                 <div className="h-8 px-3 flex items-center justify-center text-[12px] font-extrabold text-[#1a202c] rounded-r-md tabular-nums shadow-lg transition-colors duration-300" style={{ backgroundColor: thresholdAccent }}>
                    {isThresholdEditing ? (
                      <input
                        type="number"
                        min={0}
                        step={1}
                        autoFocus
                        value={thresholdInput}
                        onChange={(e) => setThresholdInput(e.target.value)}
                        onBlur={applyThresholdInput}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            applyThresholdInput();
                          }
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            setIsThresholdEditing(false);
                            setThresholdInput(String(Math.max(0, Math.round(chartThreshold))));
                          }
                        }}
                        className="w-20 bg-transparent text-center text-[12px] font-extrabold text-[#1a202c] outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                    ) : (
                      category ? fmt(chartThreshold, currencyCode) : fmt(200, currencyCode)
                    )}
                 </div>
              </div>

              {/* Bars Wrapper (Space-Between) */}
               <div className="flex items-end justify-between h-28 z-0 px-1 mb-2">
                {monthlySpend.map((m, i) => {
                  const rawSpent = barValues[i] ?? m.spent;
                  const isOver = rawSpent > chartThreshold;
                  const barHeight = Math.max(4, Math.min(100, (rawSpent / chartDomainMax) * 100));
                  
                  return (
                    <div key={i} className="flex flex-col items-center group relative h-full justify-end">
                       <div 
                         className={`w-1.5 rounded-full transition-all duration-500 ${isOver ? 'bg-[#ff1744]' : 'bg-[#00c853]'} ${rawSpent < chartThreshold * 0.1 ? 'opacity-40' : ''}`} 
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
                   {isIncomeContext ? (
                     <>
                       <span className="w-32 text-right">Earned</span>
                       <span className="w-32 text-right">Avg earned</span>
                     </>
                   ) : (
                     <>
                       <span className="flex-1 text-right">Spent per year</span>
                       <span className="w-32 text-right">Avg monthly spend</span>
                     </>
                   )}
                </div>
              {yearlyMetricRows.map(row => (
                    <div key={row.year} className="flex h-10 items-center px-6 rounded-lg hover:bg-white/[0.02] border-b border-white/[0.01] transition-all group">
                       <div className="w-20 text-[13px] font-bold text-white/40 group-hover:text-white transition-colors">{row.year}</div>
                       {isIncomeContext ? (
                         <>
                           <div className="w-32 text-right text-[13px] font-extrabold text-[#86efac] group-hover:text-[#bbf7d0] tabular-nums">{row.earned}</div>
                           <div className="w-32 text-right text-[13px] font-extrabold text-[#5b96f1] group-hover:text-[#6da2f3] tabular-nums">{row.avgMonthlyEarned}</div>
                         </>
                       ) : (
                         <>
                           <div className="flex-1 text-right text-[13px] font-extrabold text-white/90 group-hover:text-white tabular-nums">{row.spent}</div>
                           <div className="w-32 text-right text-[13px] font-extrabold text-[#5b96f1] group-hover:text-[#6da2f3] tabular-nums">{row.avgMonthlySpent}</div>
                         </>
                       )}
                    </div>
                 ))}
            </div>
         </section>


         {/* Bottom Content Area */}
          <section className="pb-10">
            <div className="flex items-center justify-between mb-3 px-2">
               <h4 className="text-[14px] font-extrabold text-white">Transactions</h4>
               <button className="text-[11px] font-bold text-[#5b96f1] hover:text-white transition-colors">View all</button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar relative">
              {Object.entries(
                transactions
                  .filter(tx => {
                    const matchesSearch = tx.merchant.toLowerCase().includes(search.toLowerCase());
                    const matchesStatus = filter === 'All' 
                      || (filter === 'Unreviewed' && tx.category.includes('FOOD')) // Fallback logic
                      || (filter === 'Income' && (tx as any).income);
                    
                    const categoryMatch = !category || tx.category.toLowerCase() === category.label.toLowerCase();
                    return categoryMatch && matchesSearch && matchesStatus;
                  })
                  .reduce((groups: { [key: string]: LegacyTransaction[] }, tx) => {
                    const dateParts = tx.date.split(' ');
                    const monthMap: {[key: string]: string} = { 'Oct': 'OCTOBER', 'Sep': 'SEPTEMBER', 'Nov': 'NOVEMBER', 'Dec': 'DECEMBER', 'Jan': 'JANUARY', 'Feb': 'FEBRUARY', 'Mar': 'MARCH' };
                    const month = monthMap[dateParts[0]] || dateParts[0].toUpperCase();
                    const year = '2025';
                    const label = `${month} ${year}`;
                    if (!groups[label]) groups[label] = [];
                    groups[label].push(tx);
                    return groups;
                  }, {})
              ).map(([dateLabel, items]) => (
                <div key={dateLabel}>
                   <div className="sticky top-0 z-20 bg-[#010810]/70 backdrop-blur-md px-2 py-2">
                    <span className="text-[10px] font-extrabold text-[#486e9e]/60 uppercase tracking-[1.5px]">
                      {dateLabel}
                    </span>
                  </div>
                  <div className="px-3">
                    {items.map(tx => (
                      <CategoryHistoryRow 
                        key={tx.id} 
                        tx={{
                          ...tx,
                          amount: fmt(tx.amount, currencyCode),
                          account: (tx as any).account || 'Personal Account',
                          income: (tx as any).income || false,
                          categoryEmoji: category?.emoji || '❓',
                          categoryClass: 'bg-white/10 text-white',
                          category: tx.category
                        } as any} 
                      />
                    ))}
                  </div>
                </div>
              ))}
              <div className="h-32" />
            </div>
         </section>
      </div>
      
      {/* ── BUDGET ADJUSTER OVERLAY (Rebalance Function) ── */}
      {isRebalanceOpen && category && (
        <div className="absolute inset-0 z-[100] bg-[#010810]/80 backdrop-blur-xl flex items-center justify-center p-8 animate-in fade-in zoom-in-95 duration-300">
           <div className="w-full max-w-[480px] bg-[#0d1b32] border border-white/10 rounded-[32px] p-8 shadow-3xl relative overflow-hidden group">
              {/* Decorative Background Gradient */}
              <div className="absolute -top-24 -right-24 w-48 h-48 bg-[#5b96f1]/10 blur-[80px] rounded-full pointer-events-none" />
              <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-[#5b96f1]/5 blur-[80px] rounded-full pointer-events-none" />

              <div className="relative z-10">
                <div className="flex justify-between items-start mb-10">
                   <div className="space-y-1">
                      <h2 className="text-[24px] font-extrabold text-white tracking-tighter">Adjust your goal</h2>
                      <p className="text-[13px] font-medium text-[#8a94a6] leading-relaxed">
                        Use the slider to see how much you could save by reducing your budget.
                      </p>
                   </div>
                   <button 
                     onClick={() => setIsRebalanceOpen(false)}
                     className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all"
                   >
                     <span className="material-symbols-outlined text-[18px]">close</span>
                   </button>
                </div>

                <div className="grid grid-cols-2 gap-8 mb-12">
                   <div className="space-y-1">
                      <p className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">New Monthly Goal</p>
                      <div className="flex items-baseline gap-1">
                        <span className="text-[18px] font-extrabold text-[#486e9e] opacity-60">{currencySymbol}</span>
                        <span className="text-[42px] font-extrabold text-white tracking-tighter tabular-nums leading-none">
                          {Math.round(rebalanceValue)}
                        </span>
                      </div>
                   </div>
                   <div className="space-y-1 text-right">
                      <p className="text-[10px] font-extrabold text-[#22c55e]/80 uppercase tracking-[1.5px]">Monthly Savings</p>
                      <div className="flex items-baseline justify-end gap-1">
                        <span className="text-[18px] font-extrabold text-[#22c55e] opacity-60">{currencySymbol}</span>
                        <span className="text-[42px] font-extrabold text-[#22c55e] tracking-tighter tabular-nums leading-none">
                          {Math.round(Math.max(0, category.budget - rebalanceValue))}
                        </span>
                      </div>
                   </div>
                </div>

                {/* SLIDER COMPONENT (Matched to Benchmark) */}
                <div className="relative h-20 flex items-center mb-12">
                   {/* Custom Track */}
                   <div className="absolute inset-x-0 h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-right from-[#5b96f1] to-[#6da2f3]" 
                        style={{ width: `${(rebalanceValue / (category.budget * 1.5)) * 100}%` }}
                      />
                   </div>
                   
                   {/* Track Markers/Circles */}
                   <div className="absolute inset-x-0 flex justify-between px-1">
                      {[0, 25, 50, 75, 100].map(p => (
                        <div key={p} className="w-1.5 h-1.5 rounded-full bg-white/10" />
                      ))}
                   </div>

                   {/* Current Budget Label Marker */}
                   <div 
                     className="absolute top-0 flex flex-col items-center gap-1 transition-all"
                     style={{ left: `${(category.budget / (category.budget * 1.5)) * 100}%`, transform: 'translateX(-50%)' }}
                   >
                      <div className="text-[10px] font-extrabold text-[#486e9e] whitespace-nowrap bg-[#0d1b32] px-2 py-0.5 rounded border border-white/5">
                        Current budget {fmt(Math.round(category.budget), currencyCode)}
                      </div>
                      <div className="w-0.5 h-4 bg-white/20" />
                   </div>

                   {/* The Actual Slider Input */}
                   <input 
                      type="range"
                      min="0"
                      max={category.budget * 1.5}
                      step="1"
                      value={rebalanceValue}
                      onChange={(e) => setRebalanceValue(Number(e.target.value))}
                      className="absolute inset-x-0 h-10 opacity-0 cursor-pointer z-20"
                   />

                   {/* Custom Thumb (Visual Only) */}
                   <div 
                     className="absolute w-8 h-8 rounded-full bg-white shadow-2xl flex items-center justify-center pointer-events-none z-10"
                     style={{ left: `${(rebalanceValue / (category.budget * 1.5)) * 100}%`, transform: 'translateX(-50%)' }}
                   >
                      <div className="w-1 h-3 flex flex-col justify-between">
                        <div className="w-full h-px bg-slate-300" />
                        <div className="w-full h-px bg-slate-300" />
                        <div className="w-full h-px bg-slate-300" />
                      </div>
                   </div>
                </div>

                <button 
                  onClick={() => {
                    if (onSave) onSave({ ...category, budget: Math.round(rebalanceValue) });
                    setIsRebalanceOpen(false);
                  }}
                  className="w-full py-4 rounded-2xl bg-[#5b96f1] hover:bg-[#6da2f3] active:scale-[0.98] transition-all text-white font-extrabold tracking-tight shadow-[0_10px_20px_rgba(91,150,241,0.2)]"
                >
                  Set new monthly budget
                </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}

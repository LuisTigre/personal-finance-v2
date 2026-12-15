import { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Category } from './CategoriesList';
import type { Transaction as SharedTransaction, TransactionGroup } from '../../data/transactions';
import CategoryHistoryRow from './CategoryHistoryRow';
import { formatMoney, normalizeCurrency } from '../../lib/currency';
import EmojiPicker from '../Shared/EmojiPicker';
import RoundAction, { RoundIcon } from '../Shared/RoundAction';
import EditIcon from '../Shared/EditIcon';
import { CATEGORY_PALETTE, normalizeColor } from '../../lib/categoryColors';

interface LegacyTransaction {
  id: string;
  date: string;
  merchant: string;
  amount: number;
  category: string;
  income?: boolean;
}

interface MonthlySpend {
  month: string;
  spent: number;
  label?: string; // e.g. "Apr 2026" — used for tooltip
  year?: number;
}

interface CategorySheetProps {
  category: Category | null;
  monthlySpend: MonthlySpend[];
  totalSpent: number;
  categories: Category[];
  overviewType?: 'expense' | 'income';
  overviewTarget?: number;
  onSave?: (updated: Category) => void;
  isEditing?: boolean;
  saveTrigger?: number;
  currencyCode?: string;
  onClose?: () => void;
  onToggleEdit?: () => void;
  /** Deletes the shown category (desktop panel action). */
  onDelete?: () => void;
  /** Shown inside a bottom sheet: no back bar or close button (the sheet has them), no own scrolling, no merchant list. */
  embedded?: boolean;
  /** Optional outside control of the Adjust budget popup (the phone sheet opens it from its own button). */
  adjustOpen?: boolean;
  onAdjustOpenChange?: (open: boolean) => void;
  /** z-index of the Adjust budget popup when embedded (it covers the whole screen, above the sheet). */
  overlayZ?: number;
  /** Colours other categories already have (colour → name); those cannot be picked. */
  takenColors?: Map<string, string>;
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


function fmt(num: number, currencyCode: string) {
  return formatMoney(num, currencyCode, {
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  });
}

function toRgba(color: string, alpha: number): string {
  const hex = color?.trim();
  if (!hex || !hex.startsWith('#')) {
    return `rgba(34,197,94,${alpha})`;
  }

  let raw = hex.slice(1);
  if (raw.length === 3) {
    raw = raw.split('').map((c) => c + c).join('');
  }

  if (raw.length !== 6) {
    return `rgba(34,197,94,${alpha})`;
  }

  const r = parseInt(raw.slice(0, 2), 16);
  const g = parseInt(raw.slice(2, 4), 16);
  const b = parseInt(raw.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(34,197,94,${alpha})`;
  }

  return `rgba(${r},${g},${b},${alpha})`;
}

type YearlyMetricRow = {
  year: string;
  spent: string;
  earned: string;
  avgMonthlySpent: string;
  avgMonthlyEarned: string;
};

function buildYearlyMetricRows(monthlySpend: MonthlySpend[], isIncomeCategory: boolean, currencyCode: string): YearlyMetricRow[] {
  const currentYear = new Date().getFullYear();
  const years = [currentYear, currentYear - 1, currentYear - 2];

  const totalByYear = monthlySpend.reduce<Map<number, number>>((acc, entry) => {
    let year = entry.year;

    if (!year && entry.label) {
      const parsedYear = Number(entry.label.split(' ').at(-1));
      if (Number.isFinite(parsedYear)) {
        year = parsedYear;
      }
    }

    if (!year) return acc;

    acc.set(year, (acc.get(year) ?? 0) + (entry.spent || 0));
    return acc;
  }, new Map<number, number>());

  return years.map((year) => {
    const total = Math.max(0, totalByYear.get(year) ?? 0);
    const annualSpent = isIncomeCategory ? 0 : total;
    const annualEarned = isIncomeCategory ? total : 0;

    return {
      year: String(year),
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
  totalSpent,
  categories,
  overviewType = 'expense',
  overviewTarget = 0,
  onSave,
  isEditing = false,
  saveTrigger = 0,
  currencyCode = 'PLN',
  onClose,
  onToggleEdit,
  onDelete,
  embedded = false,
  adjustOpen,
  onAdjustOpenChange,
  overlayZ = 200,
  takenColors,
}: CategorySheetProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [edited, setEdited] = useState<Category | null>(null);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [isColorPickerOpen, setIsColorPickerOpen] = useState(false);
  const [budgetMode, setBudgetMode] = useState('Same budget for all months');
  const [isBudgetModeOpen, setIsBudgetModeOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'All' | 'Unreviewed' | 'Income'>('All');
  const [internalAdjustOpen, setInternalAdjustOpen] = useState(false);
  const isRebalanceOpen = adjustOpen ?? internalAdjustOpen;
  const setIsRebalanceOpen = (next: boolean | ((open: boolean) => boolean)) => {
    const value = typeof next === 'function' ? next(isRebalanceOpen) : next;
    setInternalAdjustOpen(value);
    onAdjustOpenChange?.(value);
  };
  const [rebalanceValue, setRebalanceValue] = useState(0);
  const [isThresholdEditing, setIsThresholdEditing] = useState(false);
  const [thresholdInput, setThresholdInput] = useState('');
  const [isDraggingThreshold, setIsDraggingThreshold] = useState(false);
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);
  const thresholdChartRef = useRef<HTMLDivElement | null>(null);
  const customColorInputRef = useRef<HTMLInputElement>(null);

  const isIncomeCategory = category?.categoryType === 'INCOME';
  const isIncomeContext = isIncomeCategory || (!category && overviewType === 'income');
  const canAdjustThreshold = Boolean(category && isEditing && onSave);
  const currentPeriodLabel = useMemo(() => new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date()).toUpperCase(), []);
  const currentMonthShort = useMemo(() => new Intl.DateTimeFormat('en-US', {
    month: 'short',
  }).format(new Date()), []);
  const summaryPeriodLabel = useMemo(() => new Intl.DateTimeFormat('en-US', {
    month: 'short',
  }).format(new Date()), []);
  const summaryAmount = category ? (isEditing ? (edited?.spent || 0) : category.spent) : totalSpent;
  const summaryTarget = category ? (isEditing ? (edited?.budget || 0) : category.budget) : overviewTarget;
  const activeCategoryColor = (edited?.color || category?.color || '#22c55e').trim();
  const remainingToTarget = Math.max(0, summaryTarget - summaryAmount);
  const overTarget = Math.max(0, summaryAmount - summaryTarget);
  const yearlyMetricRows = useMemo(
    () => buildYearlyMetricRows(monthlySpend, Boolean(isIncomeContext), currencyCode),
    [monthlySpend, isIncomeContext, currencyCode],
  );
  const currencySymbol = new Intl.NumberFormat('en', {
    style: 'currency',
    currency: normalizeCurrency(currencyCode),
  }).formatToParts(0).find((part) => part.type === 'currency')?.value ?? normalizeCurrency(currencyCode);
  const chartThreshold = category ? (canAdjustThreshold ? (edited?.budget ?? category.budget) : category.budget) : 200;
  const liveTransactions = useMemo<LegacyTransaction[]>(() => {
    const sourceMerchants = category
      ? (category.merchants ?? [])
      : categories
          .flatMap((entry) => entry.merchants ?? [])
          .reduce<Array<{ name: string; amount: number; transactionCount: number }>>((acc, merchant) => {
            const existing = acc.find((item) => item.name === merchant.name);
            if (existing) {
              existing.amount += merchant.amount;
              existing.transactionCount += merchant.transactionCount;
            } else {
              acc.push({ ...merchant });
            }
            return acc;
          }, []);

    return sourceMerchants
      .slice()
      .sort((left, right) => right.amount - left.amount)
      .map((merchant, index) => ({
        id: `${category?.id ?? overviewType}-${merchant.name}-${index}`,
        date: currentMonthShort,
        merchant: merchant.name,
        amount: merchant.amount,
        category: category?.label ?? (isIncomeContext ? 'Income' : 'Expense'),
        income: isIncomeContext,
      }));
  }, [category, categories, currentMonthShort, isIncomeContext, overviewType]);

  const barValues = useMemo(() => {
    return monthlySpend.map((m) => m.spent);
  }, [monthlySpend]);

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
    if (!category || !canAdjustThreshold || !thresholdChartRef.current) return;

    const rect = thresholdChartRef.current.getBoundingClientRect();
    const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
    const ratioFromBottom = 1 - y / rect.height;
    const nextBudget = Math.max(0, Math.round(ratioFromBottom * chartDomainMax));

    setEdited((prev) => (prev ? { ...prev, budget: nextBudget } : prev));
    setThresholdInput(String(nextBudget));
  };

  const applyThresholdInput = () => {
    if (!category || !canAdjustThreshold) {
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


  // Initialize rebalance value when opening
  useEffect(() => {
    if (isRebalanceOpen && category) {
      setRebalanceValue(category.budget);
    }
  }, [isRebalanceOpen, category]);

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
      setIsColorPickerOpen(false);
      setIsBudgetModeOpen(false);
      setIsThresholdEditing(false);
      setIsDraggingThreshold(false);
    }
  }, [isEditing]);

  useEffect(() => {
    setThresholdInput(String(Math.max(0, Math.round(chartThreshold))));
  }, [chartThreshold]);

  // Listen for save trigger from parent
  useEffect(() => {
    if (saveTrigger > 0 && edited && onSave) {
      onSave(edited);
    }
  }, [saveTrigger]);

  // Slider range: room above the current budget and above this month's spending,
  // so a category with no budget yet (0) can still get one. A typed amount past
  // the end stretches the range.
  const adjustBase = category ? Math.max(category.budget * 1.5, category.spent * 2, 100) : 100;
  const adjustMax = Math.ceil(Math.max(adjustBase, rebalanceValue) / 50) * 50;
  const adjustPct = (value: number) => `${Math.min(100, Math.max(0, (value / adjustMax) * 100))}%`;
  const adjustDiff = category ? Math.round(category.budget - rebalanceValue) : 0;

  const adjustOverlay = () => category && (
        <div
          className={`${embedded ? 'fixed' : 'absolute z-[100]'} inset-0 bg-dark-neutral-overlay flex items-center justify-center p-4 md:p-8 animate-in fade-in zoom-in-95 duration-300`}
          style={embedded ? { zIndex: overlayZ } : undefined}
          onClick={(e) => { if (e.target === e.currentTarget) setIsRebalanceOpen(false); }}
        >
           <div className="w-full max-w-[480px] bg-dark-neutral-surface border border-dark-neutral-border rounded-[32px] p-6 md:p-8 shadow-3xl relative overflow-hidden group">
              <div className="absolute -top-24 -right-24 w-48 h-48 bg-dark-neutral-glow blur-[80px] rounded-full pointer-events-none" />
              <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-dark-neutral-glow blur-[80px] rounded-full pointer-events-none" />

              <div className="relative z-10">
                <div className="flex justify-between items-start gap-3 mb-8 md:mb-10">
                   <div className="space-y-1">
                      <h2 className="text-[18px] md:text-[24px] font-bold text-white tracking-tight">Adjust budget</h2>
                      <p className="text-[13px] font-medium text-[#8a94a6] leading-relaxed">
                        {category.budget > 0
                          ? 'Drag the slider or type an amount to see what you save each month.'
                          : 'This category has no budget yet. Drag the slider or type an amount to set one.'}
                      </p>
                   </div>
                   <RoundAction label="Close" onClick={() => setIsRebalanceOpen(false)}>
                     <RoundIcon name="close" />
                   </RoundAction>
                </div>

                <div className="grid grid-cols-2 gap-4 md:gap-8 mb-10 md:mb-12">
                   <div className="space-y-1">
                      <p className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">New Budget</p>
                      <div className="flex items-baseline gap-1">
                        <span className="text-[18px] font-extrabold text-[#486e9e] opacity-60">{currencySymbol}</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={1}
                          value={Math.round(rebalanceValue)}
                          onChange={(e) => {
                            const next = Number(e.target.value);
                            setRebalanceValue(Number.isFinite(next) ? Math.max(0, next) : 0);
                          }}
                          onFocus={(e) => e.target.select()}
                          aria-label="New monthly budget"
                          className="w-full min-w-0 bg-transparent border-b border-dashed border-white/20 focus:border-[#5b96f1] outline-none text-[34px] md:text-[42px] font-extrabold text-white tracking-tighter tabular-nums leading-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                      </div>
                   </div>
                   <div className="space-y-1 text-right">
                      <p className={`text-[10px] font-extrabold uppercase tracking-[1.5px] ${adjustDiff < 0 ? 'text-[#f59e0b]/80' : 'text-[#22c55e]/80'}`}>{adjustDiff < 0 ? 'Extra per month' : 'Monthly Savings'}</p>
                      <div className="flex items-baseline justify-end gap-1">
                        <span className={`text-[18px] font-extrabold opacity-60 ${adjustDiff < 0 ? 'text-[#f59e0b]' : 'text-[#22c55e]'}`}>{currencySymbol}</span>
                        <span className={`text-[34px] md:text-[42px] font-extrabold tracking-tighter tabular-nums leading-none ${adjustDiff < 0 ? 'text-[#f59e0b]' : 'text-[#22c55e]'}`}>
                          {Math.abs(adjustDiff)}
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
                        style={{ width: adjustPct(rebalanceValue) }}
                      />
                   </div>
                   
                   {/* Track Markers/Circles */}
                   <div className="absolute inset-x-0 flex justify-between px-1">
                      {[0, 25, 50, 75, 100].map(p => (
                        <div key={p} className="w-1.5 h-1.5 rounded-full bg-white/10" />
                      ))}
                   </div>

                   {/* Current Budget Label Marker */}
                   {category.budget > 0 && (
                   <div 
                     className="absolute top-0 flex flex-col items-center gap-1 transition-all"
                     style={{ left: adjustPct(category.budget), transform: 'translateX(-50%)' }}
                   >
                      <div className="text-[10px] font-extrabold text-[#486e9e] whitespace-nowrap bg-[#0d1b32] px-2 py-0.5 rounded border border-white/5">
                        Current budget {fmt(Math.round(category.budget), currencyCode)}
                      </div>
                      <div className="w-0.5 h-4 bg-white/20" />
                   </div>
                   )}

                   {/* The Actual Slider Input */}
                   <input 
                      type="range"
                      min="0"
                      max={adjustMax}
                      step={adjustMax > 2000 ? 10 : 5}
                      value={rebalanceValue}
                      onChange={(e) => setRebalanceValue(Number(e.target.value))}
                      className="absolute inset-x-0 h-10 opacity-0 cursor-pointer z-20"
                   />

                   {/* Custom Thumb (Visual Only) */}
                   <div 
                     className="absolute w-8 h-8 rounded-full bg-white shadow-2xl flex items-center justify-center pointer-events-none z-10"
                     style={{ left: adjustPct(rebalanceValue), transform: 'translateX(-50%)' }}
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
  );

  return (
    <div className={embedded ? 'flex flex-col relative' : 'flex-1 flex flex-col overflow-y-auto overflow-x-hidden no-scrollbar bg-[#020914]/30 relative'}>

      <div className={embedded ? 'px-4 pt-4 pb-2 flex flex-col gap-6' : 'px-4 md:px-6 py-6 flex flex-col gap-8 md:gap-6'}>
         {!embedded && (
         <div className="md:hidden flex items-center justify-between gap-2">
           <button
             type="button"
             onClick={onClose}
             aria-label="Back to categories"
             className="inline-flex items-center gap-1 h-9 px-2.5 rounded-full bg-white/[0.06] border border-white/10 text-[13px] font-bold text-white"
           >
             <span className="material-symbols-outlined text-[18px] leading-none">arrow_back</span>
             Categories
           </button>
           {category && (
             <button
               type="button"
               onClick={onToggleEdit}
               className="inline-flex items-center gap-1 h-9 px-2.5 rounded-full bg-white/[0.06] border border-white/10 text-[13px] font-bold text-white"
             >
               {isEditing ? <span className="material-symbols-outlined text-[16px] leading-none">save_alt</span> : <EditIcon size={16} />}
               {isEditing ? 'Save' : 'Edit'}
             </button>
           )}
         </div>
         )}
         
         {!embedded && (category || onClose) && (
         <div className="hidden md:flex items-center justify-end gap-2 -mb-2">
           {category && onToggleEdit && (
             <RoundAction label={isEditing ? 'Save category' : 'Edit category'} active={isEditing} onClick={onToggleEdit}>
               {isEditing ? <RoundIcon name="check" /> : <EditIcon size={15} />}
             </RoundAction>
           )}
           {category && onSave && !isEditing && (
             <RoundAction label="Adjust budget" active={isRebalanceOpen} onClick={() => setIsRebalanceOpen((open) => !open)}>
               <RoundIcon name="tune" />
             </RoundAction>
           )}
           {category && onDelete && (
             <RoundAction label="Delete category" danger onClick={onDelete}>
               <RoundIcon name="delete" />
             </RoundAction>
           )}
           {category && onClose && (
             <span className="lg:hidden">
               <RoundAction label="Close" onClick={onClose}>
                 <RoundIcon name="close" />
               </RoundAction>
             </span>
           )}
         </div>
         )}

         {/* ── IDENTITY SECTION (DYNAMIC EDIT) ── */}
         <div className={`flex ${isMobile ? 'flex-col gap-4' : 'justify-between items-center'}`}>
            <div className={`space-y-6 flex-1 ${isMobile ? 'pr-0' : 'pr-12'}`}>
                   {category ? (embedded && !isEditing ? null : (
                      <div className="flex-1 flex items-center gap-4">
                        <div className="flex items-center gap-3">
                           <div className="relative">
                             <button
                               type="button"
                               disabled={!isEditing}
                               onClick={() => {
                                 setIsColorPickerOpen((prev) => !prev);
                                 setIsEmojiPickerOpen(false);
                               }}
                               className={`w-5 h-5 rounded-full flex items-center justify-center transition-all ${isEditing ? 'hover:scale-110 cursor-pointer' : 'cursor-default'}`}
                               aria-label="Change category color"
                             >
                               <span
                                 className="w-1.5 h-1.5 rounded-full"
                                 style={{
                                   backgroundColor: activeCategoryColor,
                                   boxShadow: `0 0 8px ${toRgba(activeCategoryColor, 0.4)}`,
                                 }}
                               />
                             </button>

                             {isEditing && isColorPickerOpen && (
                               <div className="absolute left-0 top-full mt-2 z-[70] w-[220px] rounded-xl border border-dark-neutral-border bg-dark-neutral-surface p-3 shadow-2xl animate-in fade-in zoom-in-95">
                                 <p className="text-[9px] font-extrabold text-[#486e9e] uppercase tracking-[1px] mb-2">Category color</p>
                                 <div className="flex items-center gap-2 flex-wrap">
                                   {CATEGORY_PALETTE.map((c) => {
                                     const ownColor = normalizeColor(category?.color) === c;
                                     const owner = ownColor ? undefined : takenColors?.get(c);
                                     return (
                                       <button
                                         key={c}
                                         type="button"
                                         disabled={Boolean(owner)}
                                         onClick={() => {
                                           setEdited((prev) => (prev ? { ...prev, color: c } : null));
                                           setIsColorPickerOpen(false);
                                         }}
                                         title={owner ? `Used by ${owner}` : c}
                                         className={`relative w-5 h-5 rounded-full border-2 transition-all ${normalizeColor(activeCategoryColor) === c ? 'border-white scale-110' : 'border-transparent'} ${owner ? 'opacity-25 cursor-not-allowed' : ''}`}
                                         style={{ backgroundColor: c }}
                                         aria-label={owner ? `Colour used by ${owner}` : `Set color ${c}`}
                                       >
                                         {owner && <span className="absolute inset-0 flex items-center justify-center text-[10px] leading-none text-white/90">×</span>}
                                       </button>
                                     );
                                   })}
                                   <button
                                     type="button"
                                     onClick={() => customColorInputRef.current?.click()}
                                     className="w-5 h-5 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all"
                                     title="Custom color"
                                   >
                                     <span className="material-symbols-outlined text-[10px] text-white/50">palette</span>
                                   </button>
                                   <input
                                     ref={customColorInputRef}
                                     type="color"
                                     value={activeCategoryColor}
                                     onChange={(e) => {
                                       setEdited((prev) => (prev ? { ...prev, color: e.target.value } : null));
                                       setIsColorPickerOpen(false);
                                     }}
                                     className="sr-only"
                                     aria-label="Pick custom category color"
                                   />
                                 </div>
                               </div>
                             )}
                           </div>
                           
                           <div className="relative group">
                              <button 
                                disabled={!isEditing}
                                className={`w-8 h-8 md:w-10 md:h-10 rounded-xl flex items-center justify-center text-[18px] md:text-[22px] transition-all ${isEditing ? 'bg-[#5b96f1]/10 border border-[#5b96f1]/30 hover:bg-[#5b96f1]/20 scale-105' : 'bg-transparent'}`}
                                onClick={() => {
                                  setIsEmojiPickerOpen(!isEmojiPickerOpen);
                                  setIsColorPickerOpen(false);
                                }}
                              >
                                {edited?.emoji || category.emoji}
                              </button>
                              
                              {isEditing && isEmojiPickerOpen && (
                                <div className="absolute left-0 top-full mt-4 z-[60] animate-in fade-in zoom-in-95">
                                  <EmojiPicker
                                    value={edited?.emoji || category.emoji}
                                    onSelect={(picked) => setEdited(prev => prev ? { ...prev, emoji: picked } : null)}
                                    onClose={() => setIsEmojiPickerOpen(false)}
                                  />
                                </div>
                              )}
                           </div>
                        </div>
 
                        <div className="flex-1 min-w-0">
                           {isEditing ? (
                              <div>
                                <input 
                                  type="text"
                                  value={edited?.label || ''}
                                  onChange={(e) => setEdited(prev => prev ? { ...prev, label: e.target.value } : null)}
                                  className="bg-transparent border-none p-0 text-[17px] md:text-[24px] font-bold text-white focus:ring-0 focus:outline-none w-full tracking-tight"
                                  autoFocus
                                />
                              </div>
                           ) : (
                              <h3 className="text-[17px] md:text-[28px] font-bold text-white tracking-tight break-words leading-tight">
                                {category.label}
                              </h3>
                           )}
                        </div>
                     </div>
                  )) : (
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
                       <h3 className="text-[17px] md:text-[32px] font-bold text-white tracking-tight leading-tight">
                         {isIncomeContext ? 'All income categories' : 'All regular categories'}
                       </h3>
                    </div>
                  )}
            </div>

            <div className={`${isMobile ? 'text-left' : 'text-right'} space-y-3`}>
               {/* Spent Summary Data match Image benchmarks */}
               <div className="space-y-0.5">
                  <p className="text-[12px] md:text-[14px] font-semibold text-white/80 tracking-tight">{isIncomeContext ? `Earned in ${summaryPeriodLabel}` : `Spent in ${summaryPeriodLabel}`}</p>
                  <h4 className="text-[20px] md:text-[28px] font-bold text-white tracking-tight leading-tight tabular-nums whitespace-nowrap">
                    {fmt(summaryAmount, currencyCode)}
                  </h4>
                  {isIncomeContext ? (
                    <p className="text-[12px] font-semibold text-[#86efac] tabular-nums whitespace-nowrap">
                      {summaryTarget > 0
                        ? (remainingToTarget > 0
                            ? `${fmt(remainingToTarget, currencyCode)} to target`
                            : `Target reached +${fmt(overTarget, currencyCode)}`)
                        : 'No target set'}
                    </p>
                  ) : (
                    <p className="text-[12px] font-semibold text-[#486e9e] tabular-nums">
                      {fmt(category ? ((isEditing ? (edited?.budget || 0) : category.budget) - category.spent) : (0), currencyCode)} left
                    </p>
                  )}
                  {isEditing && category && (
                    <label className="md:hidden block pt-2">
                      <span className="text-[10px] font-extrabold uppercase tracking-[0.8px] text-[#6f8db8]">Budget</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="0.01"
                        value={edited?.budget ?? category.budget}
                        onChange={(event) => {
                          const next = Number(event.target.value);
                          setEdited((prev) => (prev ? { ...prev, budget: Number.isFinite(next) ? Math.max(0, next) : 0 } : prev));
                        }}
                        aria-label="Category budget"
                        className="mt-1 h-10 w-32 rounded-xl border border-white/15 bg-white/[0.04] px-3 text-[16px] font-bold text-white outline-none focus:border-[#5b96f1]"
                      />
                    </label>
                  )}
               </div>
            </div>
         </div>

         <div className="h-px bg-white/[0.03]" />

         {/* spending bar chart */}
         <div className="relative">
            <div className="flex justify-between items-center mb-6 md:mb-4">
               <div className="flex items-center gap-2">
              <span className={`w-1.5 h-1.5 rounded-full ${isIncomeContext ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`} />
              <span className="text-[9px] font-extrabold text-[#486e9e]/80 uppercase tracking-[1px]">{isIncomeContext ? 'Historical Earnings Analysis' : 'Historical Spending Analysis'}</span>
               </div>
               <button className="flex items-center gap-1 px-3 py-1 rounded bg-white/[0.03] border border-white/5 text-[9px] font-extrabold text-[#486e9e]">
                  Every item <span className="material-symbols-outlined text-[14px]">expand_more</span>
               </button>
            </div>
            <div className="h-40 flex flex-col justify-end relative isolate" ref={thresholdChartRef}>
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
                className={`absolute right-4 -translate-y-1/2 flex items-center z-[70] ${canAdjustThreshold ? 'cursor-ns-resize' : ''} ${isDraggingThreshold ? 'scale-[1.02]' : ''}`}
                style={{ top: `${thresholdLinePercent}%` }}
                title={canAdjustThreshold ? 'Drag to adjust budget or double-click to type a value' : undefined}
                onClick={() => {
                  // Keep click behavior passive; Save Budget button commits changes.
                  if (!category || !canAdjustThreshold || isThresholdEditing || isDraggingThreshold) return;
                }}
                onPointerDown={(event) => {
                  if (!category || !canAdjustThreshold || event.button !== 0) return;
                  event.preventDefault();
                  setIsDraggingThreshold(true);
                  (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId);
                  setBudgetFromClientY(event.clientY);
                }}
                onPointerMove={(event) => {
                  if (!isDraggingThreshold) return;
                  setBudgetFromClientY(event.clientY);
                }}
                onPointerUp={(event) => {
                  if (!isDraggingThreshold) return;
                  setIsDraggingThreshold(false);
                  (event.currentTarget as HTMLDivElement).releasePointerCapture(event.pointerId);
                }}
                onDoubleClick={() => {
                  if (!category || !canAdjustThreshold) return;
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
               <div className="flex items-end justify-between h-28 relative z-[90] px-1 mb-2">
                {monthlySpend.map((m, i) => {
                  const rawSpent = barValues[i] ?? m.spent;
                  const isOver = rawSpent > chartThreshold;
                  const barHeight = Math.max(4, Math.min(100, (rawSpent / chartDomainMax) * 100));
                  
                  return (
                    <div key={i} className="flex flex-col items-center group relative h-full justify-end"
                       onMouseEnter={() => setHoveredBarIndex(i)}
                       onMouseLeave={() => setHoveredBarIndex(null)}
                    >
                       {/* Hover tooltip */}
                       {hoveredBarIndex === i && rawSpent > 0 && (
                         <div className="absolute bottom-full mb-2 z-[80] bg-[#0d1b32] border border-white/10 rounded-lg px-3 py-2 shadow-xl pointer-events-none min-w-[100px] text-center left-1/2 -translate-x-1/2">
                           <p className="text-[10px] font-bold text-[#486e9e] uppercase tracking-wide whitespace-nowrap">
                             {monthlySpend[i]?.label ?? monthlySpend[i]?.month}
                           </p>
                           <p className="text-[13px] font-extrabold text-white tabular-nums whitespace-nowrap">
                             {fmt(rawSpent, currencyCode)}
                           </p>
                         </div>
                       )}
                       <div 
                         className={`w-1.5 rounded-full transition-all duration-500 ${isIncomeContext ? (isOver ? 'bg-[#00c853]' : 'bg-[#5b96f1]') : (isOver ? 'bg-[#ff1744]' : 'bg-[#00c853]')} ${rawSpent < chartThreshold * 0.1 ? 'opacity-40' : ''}`} 
                         style={{ height: `${barHeight}%` }} 
                       />
                    </div>
                  );
                })}
              </div>

              {/* Labels Wrapper */}
              <div className="flex justify-between px-1">
                {monthlySpend.map((m, i) => {
                  const isCurrent = i === monthlySpend.length - 1;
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
               <h4 className="text-[13px] font-semibold text-white">Key metrics</h4>
               <span className="material-symbols-outlined text-[16px] text-[#486e9e]/50 cursor-help">help</span>
            </div>
            <div className="space-y-0 text-[#8a94a6]">
                <div className="flex items-center px-4 md:px-6 py-2 text-[10px] font-semibold text-[#486e9e]/70 uppercase tracking-[0.06em] border-b border-white/[0.03] mb-1">
                   <span className="w-16 md:w-20">Year</span>
                   {isIncomeContext ? (
                     <>
                       <span className="flex-1 text-right">Earned</span>
                       <span className={`text-right ${isMobile ? 'w-24' : 'w-32'}`}>Avg</span>
                     </>
                   ) : (
                     <>
                       <span className="flex-1 text-right">Spent</span>
                       <span className={`text-right ${isMobile ? 'w-24' : 'w-32'}`}>Monthly avg</span>
                     </>
                   )}
                </div>
              {yearlyMetricRows.map(row => (
                    <div key={row.year} className="flex h-10 items-center px-4 md:px-6 rounded-lg hover:bg-white/[0.02] border-b border-white/[0.01] transition-all group">
                       <div className="w-16 md:w-20 text-[13px] font-semibold text-white/50 group-hover:text-white transition-colors">{row.year}</div>
                       {isIncomeContext ? (
                         <>
                           <div className="flex-1 text-right text-[13px] font-extrabold text-[#86efac] group-hover:text-[#bbf7d0] tabular-nums">{row.earned}</div>
                           <div className={`text-right text-[13px] font-extrabold text-[#5b96f1] group-hover:text-[#6da2f3] tabular-nums ${isMobile ? 'w-24' : 'w-32'}`}>{row.avgMonthlyEarned}</div>
                         </>
                       ) : (
                         <>
                           <div className="flex-1 text-right text-[13px] font-extrabold text-white/90 group-hover:text-white tabular-nums">{row.spent}</div>
                           <div className={`text-right text-[13px] font-extrabold text-[#5b96f1] group-hover:text-[#6da2f3] tabular-nums ${isMobile ? 'w-24' : 'w-32'}`}>{row.avgMonthlySpent}</div>
                         </>
                       )}
                    </div>
                 ))}
            </div>
         </section>


         {/* Bottom Content Area — in a sheet the real transactions are listed under it instead */}
          {!embedded && (
          <section className="pb-10">
            <div className="flex items-center justify-between mb-3 px-2">
               <h4 className="text-[13px] font-semibold text-white">Transactions</h4>
               <button className="text-[11px] font-bold text-[#5b96f1] hover:text-white transition-colors">View all</button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar relative">
              {Object.entries(
                liveTransactions
                  .filter(tx => {
                    const matchesSearch = tx.merchant.toLowerCase().includes(search.toLowerCase());
                    const matchesStatus = filter === 'All' 
                      || (filter === 'Unreviewed' && tx.category.includes('FOOD')) // Fallback logic
                      || (filter === 'Income' && (tx as any).income);
                    
                    const categoryMatch = !category || tx.category.toLowerCase() === category.label.toLowerCase();
                    return categoryMatch && matchesSearch && matchesStatus;
                  })
                  .reduce((groups: { [key: string]: LegacyTransaction[] }, tx) => {
                    const label = currentPeriodLabel;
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
          )}
      </div>
      
      {/* ── BUDGET ADJUSTER OVERLAY (Rebalance Function) ── */}
      {isRebalanceOpen && category && (embedded ? createPortal(adjustOverlay(), document.body) : adjustOverlay())}
    </div>
  );
}

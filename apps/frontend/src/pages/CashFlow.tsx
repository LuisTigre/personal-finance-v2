import { useEffect, useMemo, useState, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  getTransactionDetails,
  listTransactions,
  type ApiTransactionItemResponse,
  type ApiTransactionResponse,
} from '../api/transactionService';
import { useEnvironment } from '../contexts/EnvironmentContext';
import categoryService, { type Category } from '../api/categoryService';
import { UNCATEGORIZED_COLOR, uniqueCategoryColors } from '../lib/categoryColors';
import { formatMoney } from '../lib/currency';
import { useCurrency } from '../hooks/useCurrency';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const BREAKDOWN_COLORS = [
  '#3b82f6', // Blue
  '#22c55e', // Green
  '#fbbf24', // Amber
  '#f97316', // Orange
  '#ef4444', // Red
  '#a855f7', // Purple
  '#ec4899', // Pink
  '#14b8a6', // Teal
];

interface SpendBreakdownItem {
  label: string;
  amount: number;
  emoji?: string;
  color: string;
}

interface MonthData {
  month: string;
  year: number;
  netIncome: number;
  prevYearNet: number;
  spend: number;
  prevYearSpend: number;
  spendBreakdown: SpendBreakdownItem[];
  income: number;
  prevYearIncome: number;
}

type ItemDetailsMap = Map<string, ApiTransactionItemResponse[]>;

function safeDate(value: string): Date | null {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function colorForLabel(label: string): string {
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
  }
  return BREAKDOWN_COLORS[hash % BREAKDOWN_COLORS.length];
}

function initMonths(year: number): MonthData[] {
  return MONTHS.map((month) => ({
    month,
    year,
    netIncome: 0,
    prevYearNet: 0,
    spend: 0,
    prevYearSpend: 0,
    spendBreakdown: [],
    income: 0,
    prevYearIncome: 0,
  }));
}

/** Where a category's spending is counted: the top-level category (a subcategory rolls up into its parent). */
type TopCategory = { label: string; emoji?: string; color?: string };
type CategoryRollup = Map<string, TopCategory>;

function buildCategoryRollup(categories: Category[]): CategoryRollup {
  const map: CategoryRollup = new Map();
  // Each top-level category's own colour, made distinct where two share one.
  const colors = uniqueCategoryColors(categories.filter((c) => !c.parentCategoryId).map((c) => ({ id: c.id, color: c.color, createdAt: c.createdAt })));
  for (const cat of categories) {
    const top = { label: cat.name, emoji: cat.emoji, color: colors.get(cat.id) };
    map.set(cat.id, top);
    for (const sub of cat.subcategories ?? []) map.set(sub.id, top);
  }
  // A list may also come flat, with each subcategory pointing at its parent.
  for (const cat of categories) {
    const parent = cat.parentCategoryId ? map.get(cat.parentCategoryId) : undefined;
    if (parent) map.set(cat.id, parent);
  }
  return map;
}

function buildMonthlyData(
  transactions: ApiTransactionResponse[],
  currentYear: number,
  itemDetailsByTransaction: ItemDetailsMap,
  rollup: CategoryRollup = new Map(),
): MonthData[] {
  // Same rule as the Categories page: a subcategory (Groceries) is part of its
  // parent (Food), so it is never shown as a separate slice. Spending with no
  // category is "Uncategorized", not the merchant's name.
  const topOf = (categoryId?: string | null, categoryName?: string | null, emoji?: string | null): TopCategory | null => {
    const known = categoryId ? rollup.get(categoryId) : undefined;
    if (known) return known;
    // Once the category list has loaded, it is the source of truth: a category
    // missing from it was deleted (the backend archives a category that has
    // transactions, and they keep its old name), so its spending counts as
    // Uncategorized rather than under a name that no longer exists.
    if (rollup.size > 0) return null;
    // Only while the list is unavailable, fall back to the name saved on the transaction.
    const name = categoryName?.trim();
    return name ? { label: name, emoji: emoji || undefined } : null;
  };
  const months = initMonths(currentYear);
  const currentBreakdowns: Array<Map<string, { amount: number; emoji?: string; color?: string }>> = Array.from(
    { length: 12 },
    () => new Map(),
  );

  for (const tx of transactions) {
    const parsedDate = safeDate(tx.transactionDate);
    if (!parsedDate) continue;

    const txYear = parsedDate.getFullYear();
    const txMonth = parsedDate.getMonth();
    const amount = Math.abs(Number(tx.amount) || 0);
    const isIncome = tx.type === 'INCOME';
    const isExpense = tx.type === 'EXPENSE';

    if (txYear === currentYear) {
      if (isIncome) {
        months[txMonth].income += amount;
      }
      if (isExpense) {
        months[txMonth].spend += amount;

        const addBreakdown = (label: string, value: number, emoji?: string, color?: string) => {
          const existing = currentBreakdowns[txMonth].get(label);
          if (existing) {
            existing.amount += value;
          } else {
            currentBreakdowns[txMonth].set(label, {
              amount: value,
              emoji,
              color,
            });
          }
        };

        const itemDetails = itemDetailsByTransaction.get(tx.id) ?? [];
        if (tx.itemized && itemDetails.length > 0) {
          itemDetails.forEach((item) => {
            const itemAmount = Math.abs(Number(item.amount) || 0);
            if (itemAmount <= 0) return;
            const top = topOf(item.categoryId, item.categoryName, item.categoryEmoji)
              ?? topOf(tx.categoryId, tx.categoryName, tx.categoryEmoji);
            addBreakdown(top?.label ?? 'Uncategorized', itemAmount, top?.emoji, top ? top.color : UNCATEGORIZED_COLOR);
          });
        } else {
          const top = topOf(tx.categoryId, tx.categoryName, tx.categoryEmoji);
          addBreakdown(top?.label ?? 'Uncategorized', amount, top?.emoji, top ? top.color : UNCATEGORIZED_COLOR);
        }
      }
    }

    if (txYear === currentYear - 1) {
      if (isIncome) {
        months[txMonth].prevYearIncome += amount;
      }
      if (isExpense) {
        months[txMonth].prevYearSpend += amount;
      }
    }
  }

  return months.map((month, idx) => {
    const spendBreakdown = Array.from(currentBreakdowns[idx].entries())
      .map(([label, value]) => ({
        label,
        amount: value.amount,
        emoji: value.emoji,
        color: value.color ?? colorForLabel(label),
      }))
      .sort((a, b) => b.amount - a.amount);
    if (spendBreakdown.length > 8) {
      const rest = spendBreakdown.splice(7);
      // Named so it is not mistaken for a category called "Other(s)".
      spendBreakdown.push({ label: `${rest.length} more categories`, amount: rest.reduce((sum, item) => sum + item.amount, 0), emoji: undefined, color: '#475569' });
    }

    return {
      ...month,
      netIncome: month.income - month.spend,
      prevYearNet: month.prevYearIncome - month.prevYearSpend,
      spendBreakdown,
    };
  });
}

/** Percent change vs the comparison value; null when there is nothing to compare against. */
function getPct(curr: number, prev: number): number | null {
  if (prev === 0) return null;
  return ((curr - prev) / Math.abs(prev)) * 100;
}

/* ── Chart geometry ──────────────────────────────────────────────────────────
 * One scale drives gridlines, axis labels, bars and the previous-year line, so
 * a bar of 500 always reaches the "500" gridline. */
const PLOT_H = 160;

interface Scale {
  lo: number;
  hi: number;
  ticks: number[];
}

/** Rounds a raw step up to 1, 2, 2.5 or 5 times a power of ten. */
function niceStep(raw: number): number {
  if (raw <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(raw));
  const f = raw / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * exp;
}

/** About four evenly spaced round ticks that cover every value and zero. */
function buildScale(values: number[]): Scale {
  let max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  if (max === 0 && min === 0) max = 100;
  const step = niceStep((max - min) / 4);
  const hi = Math.ceil(max / step) * step;
  const lo = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let t = hi; t >= lo - step / 2; t -= step) ticks.push(Math.round(t * 100) / 100 || 0);
  return { lo, hi, ticks };
}

function yOf(scale: Scale, v: number): number {
  return ((scale.hi - v) / (scale.hi - scale.lo)) * PLOT_H;
}

/** Short axis label: 1500 → "1.5k", 500 → "500". The card title already shows the currency. */
function formatTick(v: number): string {
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs >= 1000) return `${sign}${Number((abs / 1000).toFixed(1))}k`;
  return `${sign}${Math.round(abs)}`;
}

/** Green when the change is good, red when bad, grey when flat. Spending going up is bad. */
function TrendBadge({ pct, goodWhenUp }: { pct: number; goodWhenUp: boolean }) {
  const change = Math.abs(pct) < 0.05 ? 0 : pct;
  const tone = change === 0 ? 'neutral' : (change > 0) === goodWhenUp ? 'good' : 'bad';
  const toneClass = {
    neutral: 'bg-white/5 text-[#8a94a6] border-white/10',
    good: 'bg-green-500/10 text-green-400 border-green-500/20',
    bad: 'bg-red-500/10 text-red-400 border-red-500/20',
  }[tone];
  const icon = change === 0 ? 'trending_flat' : change > 0 ? 'trending_up' : 'trending_down';
  const text = Math.abs(change) >= 1000 ? '>999%' : `${Math.abs(change).toFixed(1)}%`;
  return (
    <div className={`flex items-center gap-1.5 h-6 px-2 rounded-lg text-[10px] font-black border ${toneClass}`}>
      <span className="material-symbols-outlined text-[14px]">{icon}</span>
      {text}
    </div>
  );
}

function ChartFrame({
  title,
  value,
  pct,
  goodWhenUp,
  vsValue,
  vsLabel,
  periodLabel,
  scale,
  prevValues,
  prevColor = 'rgba(255,255,255,0.18)',
  hoverIdx,
  nowMonth,
  children,
  className = '',
  valueColor = 'text-white',
  formatValue,
  onViewMore,
}: {
  title: string;
  value: number;
  pct: number | null;
  goodWhenUp: boolean;
  vsValue: number;
  vsLabel: string;
  periodLabel: string;
  scale: Scale;
  prevValues: number[];
  prevColor?: string;
  hoverIdx: number | null;
  nowMonth: number;
  children: React.ReactNode;
  className?: string;
  valueColor?: string;
  formatValue: (amount: number) => string;
  onViewMore?: () => void;
}) {
  const showPrev = prevValues.some((v) => v !== 0);
  return (
    <div className={`bg-[#030712] border border-[#1e293b] rounded-2xl p-4 md:p-6 relative overflow-visible shadow-2xl transition-all hover:border-white/10 ${className}`}>
      <div className="flex items-start justify-between gap-3 mb-6 relative z-10">
        <div className="min-w-0">
          <p className="text-[10px] uppercase font-black tracking-[0.2em] text-[#4e617d] mb-2">{title}</p>
          <h3 className={`font-black tracking-tight ${valueColor} text-[26px] md:text-[32px] leading-tight tabular-nums`}>
            {formatValue(value)}
          </h3>
          <p className="text-[10px] font-black text-[#4e617d] uppercase mt-1">{periodLabel}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3">
            {pct !== null && <TrendBadge pct={pct} goodWhenUp={goodWhenUp} />}
            <span className="text-[10px] font-bold text-[#4e617d]">
              vs <span className="text-white/50">{formatValue(vsValue)}</span> in {vsLabel}
            </span>
          </div>
        </div>
        <button
          onClick={onViewMore}
          aria-label={`View ${title} transactions`}
          className="flex items-center gap-1 h-8 pl-3 pr-2 rounded-full border border-white/5 bg-white/[0.02] text-[10px] font-black text-[#4e617d] hover:text-white hover:bg-white/10 transition-all shrink-0"
        >
          VIEW
          <span className="material-symbols-outlined text-[16px]">north_east</span>
        </button>
      </div>

      {/* Plot: gridlines and labels sit exactly where the scale puts their values */}
      <div className="relative ml-9 z-20" style={{ height: PLOT_H }}>
        {scale.ticks.map((t) => (
          <div key={t} className="absolute left-0 right-0 pointer-events-none" style={{ top: yOf(scale, t) }}>
            <div className={`border-t ${t === 0 ? 'border-white/20' : 'border-white/[0.05]'}`} />
            <span className="absolute -left-9 w-7 text-right -translate-y-1/2 text-[9px] font-black tabular-nums text-[#4e617d]">
              {formatTick(t)}
            </span>
          </div>
        ))}

        {showPrev && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" viewBox={`0 0 1200 ${PLOT_H}`} preserveAspectRatio="none">
            <path
              d={prevValues.map((v, i) => `${i === 0 ? 'M' : 'L'} ${(i + 0.5) * 100} ${yOf(scale, v)}`).join(' ')}
              fill="none"
              stroke={prevColor}
              strokeWidth="1.5"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}

        <div className="absolute inset-0 grid grid-cols-12">{children}</div>
      </div>

      {/* Month labels: one letter on phones, short names from sm up */}
      <div className="ml-9 grid grid-cols-12 mt-2">
        {MONTHS.map((m, i) => {
          const active = i === hoverIdx || (hoverIdx === null && i === nowMonth);
          return (
            <div key={m} className="flex flex-col items-center">
              <span className={`text-[9px] font-black transition-colors ${active ? 'text-white' : 'text-[#4e617d]'}`}>
                <span className="sm:hidden">{m[0]}</span>
                <span className="hidden sm:inline">{m}</span>
              </span>
              <span className={`mt-1 w-1 h-1 rounded-full ${i === nowMonth ? 'bg-[#5b96f1]' : 'bg-transparent'}`} />
            </div>
          );
        })}
      </div>

      {showPrev && (
        <div className="flex items-center gap-2 mt-3 text-[9px] font-bold text-[#4e617d]">
          <svg width="18" height="4"><line x1="0" y1="2" x2="18" y2="2" stroke={prevColor} strokeWidth="1.5" strokeDasharray="4 4" /></svg>
          Last year
        </div>
      )}
    </div>
  );
}

/** One month's column: a hover/tap target the full height of the plot. */
function MonthColumn({
  hovered,
  onEnter,
  onLeave,
  onTap,
  children,
}: {
  hovered: boolean;
  onEnter: () => void;
  onLeave: () => void;
  onTap: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative h-full cursor-pointer select-none" onMouseEnter={onEnter} onMouseLeave={onLeave} onClick={onTap}>
      <div className={`absolute inset-y-0 inset-x-0.5 rounded-lg bg-white/[0.04] transition-opacity ${hovered ? 'opacity-100' : 'opacity-0'}`} />
      {children}
    </div>
  );
}

/** A bar from zero to v; nothing at all for an empty month. */
function ZeroBar({ scale, v, className }: { scale: Scale; v: number; className: string }) {
  if (v === 0) return null;
  const y0 = yOf(scale, 0);
  const y = yOf(scale, v);
  return (
    <div
      className={`absolute left-1/2 -translate-x-1/2 w-2 md:w-3 rounded-full transition-all duration-500 ${className}`}
      style={{ top: Math.min(y, y0), height: Math.max(2, Math.abs(y0 - y)) }}
    />
  );
}

export default function CashFlow() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentEnvironmentId } = useEnvironment();
  const { currencyCode } = useCurrency();
  const [transactions, setTransactions] = useState<ApiTransactionResponse[]>([]);
  const [itemDetailsByTransaction, setItemDetailsByTransaction] = useState<ItemDetailsMap>(new Map());
  const [loading, setLoading] = useState(false);
  const [globalHoverIdx, setGlobalHoverIdx] = useState<number | null>(null);
  const [activeInspectorIdx, setActiveInspectorIdx] = useState<number | null>(null);

  const now = new Date();
  const currentYear = now.getFullYear();
  const nowMonth = now.getMonth();

  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const period = params.get('period') || 'ytd';
  const compareMode = params.get('compare') || 'previous-period';

  useEffect(() => {
    if (!currentEnvironmentId) {
      setTransactions([]);
      setItemDetailsByTransaction(new Map());
      return;
    }

    const load = async () => {
      try {
        setLoading(true);
        const response = await listTransactions(currentEnvironmentId);
        setTransactions(response.items ?? []);
      } catch (error) {
        console.error('Failed to load cashflow transactions:', error);
        setTransactions([]);
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [currentEnvironmentId]);

  // Category tree, to roll subcategories up into their parent in the breakdown.
  const [categoryRollup, setCategoryRollup] = useState<CategoryRollup>(new Map());
  useEffect(() => {
    if (!currentEnvironmentId) { setCategoryRollup(new Map()); return; }
    let cancelled = false;
    categoryService.listCategories(currentEnvironmentId)
      .then((cats) => { if (!cancelled) setCategoryRollup(buildCategoryRollup(cats)); })
      .catch(() => { if (!cancelled) setCategoryRollup(new Map()); });
    return () => { cancelled = true; };
  }, [currentEnvironmentId]);

  useEffect(() => {
    let isCancelled = false;

    const loadItemDetails = async () => {
      if (!currentEnvironmentId) {
        setItemDetailsByTransaction(new Map());
        return;
      }

      const itemizedExpenseTransactions = transactions.filter(
        (tx) => tx.type === 'EXPENSE' && tx.itemized && tx.itemCount > 0,
      );

      if (itemizedExpenseTransactions.length === 0) {
        setItemDetailsByTransaction(new Map());
        return;
      }

      const entries = await Promise.all(
        itemizedExpenseTransactions.map(async (tx) => {
          try {
            const details = await getTransactionDetails(currentEnvironmentId, tx.id);
            return [tx.id, (details.items || []) as ApiTransactionItemResponse[]] as const;
          } catch (error) {
            console.error(`Failed to load item details for cashflow tx ${tx.id}:`, error);
            return [tx.id, [] as ApiTransactionItemResponse[]] as const;
          }
        }),
      );

      if (isCancelled) return;
      setItemDetailsByTransaction(new Map(entries));
    };

    void loadItemDetails();

    return () => {
      isCancelled = true;
    };
  }, [currentEnvironmentId, transactions]);

  const formatValue = (amount: number) => formatMoney(amount, currencyCode);

  const data = useMemo(
    () => buildMonthlyData(transactions, currentYear, itemDetailsByTransaction, categoryRollup),
    [transactions, currentYear, itemDetailsByTransaction, categoryRollup],
  );

  const netFromTx = (tx: ApiTransactionResponse): number => {
    const amount = Math.abs(Number(tx.amount) || 0);
    if (tx.type === 'INCOME') return amount;
    if (tx.type === 'EXPENSE') return -amount;
    return 0;
  };

  const spendFromTx = (tx: ApiTransactionResponse): number => (tx.type === 'EXPENSE' ? Math.abs(Number(tx.amount) || 0) : 0);
  const incomeFromTx = (tx: ApiTransactionResponse): number => (tx.type === 'INCOME' ? Math.abs(Number(tx.amount) || 0) : 0);

  const range = useMemo(() => {
    const end = new Date(now);
    const start = new Date(now);

    if (period === 'ytd') {
      start.setMonth(0, 1);
    } else if (period === '1m') {
      start.setMonth(now.getMonth() - 1);
    } else if (period === '3m') {
      start.setMonth(now.getMonth() - 3);
    } else if (period === '1y') {
      start.setFullYear(now.getFullYear() - 1);
    } else {
      const minTs = transactions.length > 0
        ? Math.min(...transactions.map((tx) => new Date(tx.transactionDate).getTime()))
        : now.getTime();
      start.setTime(minTs);
    }

    start.setHours(0, 0, 0, 0);
    const durationMs = Math.max(1, end.getTime() - start.getTime());
    const previousEnd = new Date(start.getTime() - 1);

    let compareStart: Date;
    let compareEnd: Date;
    // Year to date has no shorter "previous period": compare with the same dates last year.
    if (compareMode === 'previous-year' || period === 'ytd') {
      compareStart = new Date(start);
      compareStart.setFullYear(compareStart.getFullYear() - 1);
      compareEnd = new Date(end);
      compareEnd.setFullYear(compareEnd.getFullYear() - 1);
    } else {
      compareEnd = previousEnd;
      compareStart = new Date(previousEnd.getTime() - durationMs);
    }

    return { start, end, compareStart, compareEnd };
  }, [period, compareMode, transactions, now]);

  const inRange = (date: Date, from: Date, to: Date) => date >= from && date <= to;

  const currentRangeTx = useMemo(() => {
    return transactions.filter((tx) => {
      const date = safeDate(tx.transactionDate);
      return date ? inRange(date, range.start, range.end) : false;
    });
  }, [transactions, range]);

  const compareRangeTx = useMemo(() => {
    return transactions.filter((tx) => {
      const date = safeDate(tx.transactionDate);
      return date ? inRange(date, range.compareStart, range.compareEnd) : false;
    });
  }, [transactions, range]);

  const effectiveHoverIdx = activeInspectorIdx !== null ? activeInspectorIdx : globalHoverIdx;
  const activeIdxForData = effectiveHoverIdx !== null ? effectiveHoverIdx : nowMonth;
  const activeData = data[activeIdxForData] ?? data[nowMonth] ?? initMonths(currentYear)[nowMonth];

  const currPeriodNet = currentRangeTx.reduce((sum, tx) => sum + netFromTx(tx), 0);
  const prevPeriodNet = compareRangeTx.reduce((sum, tx) => sum + netFromTx(tx), 0);
  const currPeriodSpend = currentRangeTx.reduce((sum, tx) => sum + spendFromTx(tx), 0);
  const prevPeriodSpend = compareRangeTx.reduce((sum, tx) => sum + spendFromTx(tx), 0);
  const currPeriodIncome = currentRangeTx.reduce((sum, tx) => sum + incomeFromTx(tx), 0);
  const prevPeriodIncome = compareRangeTx.reduce((sum, tx) => sum + incomeFromTx(tx), 0);

  const periodLabel = `${new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(range.start)} - ${new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(range.end)} ${range.end.getFullYear()}`;
  const compareLabel = `${new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(range.compareStart)} - ${new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(range.compareEnd)} ${range.compareEnd.getFullYear()}`;

  const scaleNet = buildScale(data.flatMap((m) => [m.netIncome, m.prevYearNet]));
  const scaleSpend = buildScale(data.flatMap((m) => [m.spend, m.prevYearSpend]));
  const scaleIncome = buildScale(data.flatMap((m) => [m.income, m.prevYearIncome]));

  const handleBarInteraction = (idx: number) => {
    setActiveInspectorIdx((current) => (current === idx ? null : idx));
  };

  const columnHandlers = (i: number) => ({
    hovered: effectiveHoverIdx === i,
    onEnter: () => { if (activeInspectorIdx === null) setGlobalHoverIdx(i); },
    onLeave: () => { if (activeInspectorIdx === null) setGlobalHoverIdx(null); },
    onTap: () => handleBarInteraction(i),
  });

  const handleViewMore = useCallback(() => {
    // Link to transactions with a filter for the selected month/year
    navigate(`/transactions?month=${activeData.month}&year=${activeData.year}`);
  }, [navigate, activeData]);

  const hovering = effectiveHoverIdx !== null;
  const shownNet = hovering ? activeData.netIncome : currPeriodNet;
  const monthVsLabel = `${activeData.month} ${activeData.year - 1}`;

  return (
    <div className="flex-1 flex flex-col font-manrope overflow-hidden text-white bg-[#010810]">
      <div className="flex-1 overflow-y-auto p-4 pb-24 md:p-8 max-w-[1440px] mx-auto w-full space-y-6 md:space-y-8">
        {loading && (
          <div className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.03] px-4 py-2 text-[11px] font-black text-white/50 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
            SYNCHRONIZING FINANCIAL DATA...
          </div>
        )}

        <ChartFrame
          title="Net income"
          value={shownNet}
          valueColor={shownNet < 0 ? 'text-red-400' : 'text-green-400'}
          pct={hovering ? getPct(activeData.netIncome, activeData.prevYearNet) : getPct(currPeriodNet, prevPeriodNet)}
          goodWhenUp
          vsValue={hovering ? activeData.prevYearNet : prevPeriodNet}
          vsLabel={hovering ? monthVsLabel : compareLabel}
          periodLabel={hovering ? `${activeData.month} ${activeData.year}` : periodLabel}
          scale={scaleNet}
          prevValues={data.map((m) => m.prevYearNet)}
          hoverIdx={effectiveHoverIdx}
          nowMonth={nowMonth}
          formatValue={formatValue}
          onViewMore={handleViewMore}
        >
          {data.map((month, i) => (
            <MonthColumn key={month.month} {...columnHandlers(i)}>
              <ZeroBar
                scale={scaleNet}
                v={month.netIncome}
                className={month.netIncome >= 0 ? 'bg-gradient-to-t from-green-600 to-green-400' : 'bg-gradient-to-b from-red-600 to-red-400'}
              />
            </MonthColumn>
          ))}
        </ChartFrame>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 lg:gap-10">
          <ChartFrame
            title="Spend"
            value={hovering ? activeData.spend : currPeriodSpend}
            pct={hovering ? getPct(activeData.spend, activeData.prevYearSpend) : getPct(currPeriodSpend, prevPeriodSpend)}
            goodWhenUp={false}
            vsValue={hovering ? activeData.prevYearSpend : prevPeriodSpend}
            vsLabel={hovering ? monthVsLabel : compareLabel}
            periodLabel={hovering ? `${activeData.month} ${activeData.year}` : periodLabel}
            scale={scaleSpend}
            prevValues={data.map((m) => m.prevYearSpend)}
            hoverIdx={effectiveHoverIdx}
            nowMonth={nowMonth}
            formatValue={formatValue}
            onViewMore={handleViewMore}
          >
            {data.map((month, i) => {
              const isHovered = effectiveHoverIdx === i;
              const isInspected = activeInspectorIdx === i;
              // Keep the breakdown card on screen for the first and last months
              const tipAlign = i <= 3 ? 'left-0' : i >= 8 ? 'right-0' : 'left-1/2 -translate-x-1/2';
              let stacked = 0;

              return (
                <MonthColumn key={month.month} {...columnHandlers(i)}>
                  {(isHovered || isInspected) && month.spend > 0 && (
                    <div className={`absolute ${tipAlign} bottom-full mb-3 z-[100] pointer-events-none animate-in fade-in zoom-in`}>
                      <div className="bg-dark-neutral-surface border border-dark-neutral-border rounded-2xl shadow-[0_25px_60px_rgba(0,0,0,0.6)] p-4 w-60">
                        <div className="flex justify-between items-center mb-3">
                          <span className="text-[12px] font-black text-white tracking-tight">{month.month} {month.year}</span>
                          <span className="text-[12px] font-black text-white tabular-nums">{formatValue(month.spend)}</span>
                        </div>
                        <div className="h-px bg-white/10 w-full mb-3" />
                        <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                          {month.spendBreakdown.map((item) => (
                            <div key={item.label} className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                                {item.emoji && <span className="text-[13px]">{item.emoji}</span>}
                                <span className="text-[11px] font-bold text-[#8a94a6] truncate">{item.label}</span>
                              </div>
                              <span className="text-[11px] font-black text-white/90 tabular-nums shrink-0">{formatValue(item.amount)}</span>
                            </div>
                          ))}
                        </div>
                        {isInspected && (
                          <p className="mt-3 pt-2 border-t border-white/5 text-center text-[9px] font-black text-blue-400 uppercase tracking-widest">Tap again to close</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Stacked categories, from the zero line up */}
                  {month.spendBreakdown.map((item) => {
                    const top = yOf(scaleSpend, stacked + item.amount);
                    const bottom = yOf(scaleSpend, stacked);
                    stacked += item.amount;
                    return (
                      <div
                        key={item.label}
                        className="absolute left-1/2 -translate-x-1/2 w-2.5 md:w-3.5 rounded-[2px]"
                        style={{ top, height: Math.max(1.5, bottom - top - 1), backgroundColor: item.color }}
                      />
                    );
                  })}
                </MonthColumn>
              );
            })}
          </ChartFrame>

          <ChartFrame
            title="Income"
            value={hovering ? activeData.income : currPeriodIncome}
            valueColor="text-green-400"
            pct={hovering ? getPct(activeData.income, activeData.prevYearIncome) : getPct(currPeriodIncome, prevPeriodIncome)}
            goodWhenUp
            vsValue={hovering ? activeData.prevYearIncome : prevPeriodIncome}
            vsLabel={hovering ? monthVsLabel : compareLabel}
            periodLabel={hovering ? `${activeData.month} ${activeData.year}` : periodLabel}
            scale={scaleIncome}
            prevValues={data.map((m) => m.prevYearIncome)}
            prevColor="rgba(34, 197, 94, 0.35)"
            hoverIdx={effectiveHoverIdx}
            nowMonth={nowMonth}
            formatValue={formatValue}
            onViewMore={handleViewMore}
          >
            {data.map((month, i) => (
              <MonthColumn key={month.month} {...columnHandlers(i)}>
                <ZeroBar scale={scaleIncome} v={month.income} className="bg-gradient-to-t from-blue-600 to-blue-400" />
              </MonthColumn>
            ))}
          </ChartFrame>
        </div>
      </div>
    </div>
  );
}

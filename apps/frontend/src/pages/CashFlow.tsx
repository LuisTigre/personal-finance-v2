import { useEffect, useMemo, useState, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  getTransactionDetails,
  listTransactions,
  type ApiTransactionItemResponse,
  type ApiTransactionResponse,
} from '../api/transactionService';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { formatMoney, getCurrencySymbol } from '../lib/currency';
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

function buildMonthlyData(
  transactions: ApiTransactionResponse[],
  currentYear: number,
  itemDetailsByTransaction: ItemDetailsMap,
): MonthData[] {
  const months = initMonths(currentYear);
  const currentBreakdowns: Array<Map<string, { amount: number; emoji?: string }>> = Array.from(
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

        const addBreakdown = (label: string, value: number, emoji?: string) => {
          const existing = currentBreakdowns[txMonth].get(label);
          if (existing) {
            existing.amount += value;
          } else {
            currentBreakdowns[txMonth].set(label, {
              amount: value,
              emoji,
            });
          }
        };

        const itemDetails = itemDetailsByTransaction.get(tx.id) ?? [];
        if (tx.itemized && itemDetails.length > 0) {
          itemDetails.forEach((item) => {
            const itemAmount = Math.abs(Number(item.amount) || 0);
            if (itemAmount <= 0) return;
            const label =
              item.categoryName?.trim()
              || tx.categoryName?.trim()
              || item.name?.trim()
              || tx.merchant?.trim()
              || 'Uncategorized';
            addBreakdown(label, itemAmount, item.categoryEmoji || tx.categoryEmoji || undefined);
          });
        } else {
          const label = tx.categoryName?.trim() || tx.merchant?.trim() || 'Uncategorized';
          addBreakdown(label, amount, tx.categoryEmoji || undefined);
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
        color: colorForLabel(label),
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8); // Increased to 8 for richer data

    return {
      ...month,
      netIncome: month.income - month.spend,
      prevYearNet: month.prevYearIncome - month.prevYearSpend,
      spendBreakdown,
    };
  });
}

function getPct(curr: number, prev: number) {
  if (prev === 0) return 0;
  return ((curr - prev) / Math.abs(prev)) * 100;
}

function ChartFrame({
  title,
  value,
  pct,
  vsValue,
  vsLabel,
  yAxisLabels,
  periodLabel,
  children,
  className = '',
  valueColor = 'text-white',
  formatValue,
  zeroLabel,
  onViewMore,
}: {
  title: string;
  value: number;
  pct?: number;
  vsValue?: number;
  vsLabel?: string;
  yAxisLabels: string[];
  periodLabel: string;
  children: React.ReactNode;
  className?: string;
  valueColor?: string;
  formatValue: (amount: number) => string;
  zeroLabel: string;
  onViewMore?: () => void;
}) {
  return (
    <div className={`bg-[#030712] border border-[#1e293b] rounded-2xl p-4 md:p-6 relative overflow-visible shadow-2xl transition-all hover:border-white/10 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6 relative z-10">
        <div>
          <p className="text-[10px] uppercase font-black tracking-[0.2em] text-[#4e617d] mb-2">{title}</p>
          <div className="flex flex-col md:flex-row md:items-baseline gap-2">
            <h3 className={`font-black tracking-tight ${valueColor} text-[26px] md:text-[32px] leading-tight`}>
              {formatValue(value)}
            </h3>
            <p className="text-[10px] font-black text-[#4e617d] uppercase opacity-60">{periodLabel}</p>
          </div>
          {pct !== undefined && vsValue !== undefined && (
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <div className={`flex items-center gap-1.5 h-6 px-2 rounded-lg text-[10px] font-black ${pct > 0 ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'} border ${pct > 0 ? 'border-green-500/20' : 'border-red-500/20'}`}>
                <span className="material-symbols-outlined text-[14px]">{pct > 0 ? 'trending_up' : 'trending_down'}</span>
                {Math.abs(pct).toFixed(1)}%
              </div>
              <span className="text-[10px] font-bold text-[#4e617d]">
                vs <span className="text-white/40">{formatValue(vsValue)}</span> <span className="opacity-60">in {vsLabel}</span>
              </span>
            </div>
          )}
        </div>
        <button 
          onClick={onViewMore}
          className="flex items-center self-start sm:self-center gap-2 px-3 py-1.5 rounded-full border border-white/5 bg-white/[0.02] text-[10px] font-black text-[#4e617d] hover:text-white hover:bg-white/10 hover:border-white/20 transition-all group shrink-0"
        >
          VIEW MORE
          <span className="material-symbols-outlined text-[16px] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">north_east</span>
        </button>
      </div>

      <div className="h-40 md:h-48 flex relative mt-8 z-20 pb-2">
        <div className="absolute left-0 top-0 bottom-0 flex flex-col justify-between py-1 pointer-events-none z-30">
          {yAxisLabels.map((lbl, idx) => (
            <span key={idx} className="text-[#4e617d] text-[9px] font-black tabular-nums">{lbl}</span>
          ))}
        </div>

        <div className="absolute inset-0 flex flex-col justify-between py-2 pointer-events-none ml-10">
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/10 w-full relative">
            <span className="absolute -left-2 text-[10px] font-black text-[#4e617d] -translate-y-1/2">{zeroLabel}</span>
          </div>
          <div className="border-t border-white/[0.03] w-full" />
        </div>

        <div className="flex-1 ml-10 flex items-end justify-between relative px-2">{children}</div>
      </div>
    </div>
  );
}

function NowIndicator({ monthIdx, nowMonth }: { monthIdx: number; nowMonth: number }) {
  if (monthIdx !== nowMonth) return null;
  return (
    <div className="absolute top-[-24px] bottom-0 w-[1px] bg-white/10 flex flex-col items-center pointer-events-none z-10">
      <div className="bg-[#111827] text-[9px] font-black px-2 py-0.5 rounded-full border border-white/10 text-white shadow-xl mb-1 ring-4 ring-[#030712]">Now</div>
      <div className="w-1.5 h-1.5 bg-white rounded-full border-2 border-[#030712] -mt-1" />
    </div>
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
  const currencySymbol = useMemo(() => getCurrencySymbol(currencyCode), [currencyCode]);

  const data = useMemo(
    () => buildMonthlyData(transactions, currentYear, itemDetailsByTransaction),
    [transactions, currentYear, itemDetailsByTransaction],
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

    const durationMs = Math.max(1, end.getTime() - start.getTime());
    const previousEnd = new Date(start.getTime() - 86400000);

    let compareStart: Date;
    let compareEnd: Date;
    if (compareMode === 'previous-year') {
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

  const axisLabel = (value: number) => {
    const abs = Math.abs(value);
    if (abs >= 1000) return `${currencySymbol}${Math.round(abs / 1000)}K`;
    return `${currencySymbol}${Math.round(abs)}`;
  };

  const maxNet = Math.max(
    1000,
    ...data.map((month) => Math.max(Math.abs(month.netIncome), Math.abs(month.prevYearNet))),
  );
  const maxSpend = Math.max(1000, ...data.map((month) => Math.max(month.spend, month.prevYearSpend)));
  const maxIncome = Math.max(1000, ...data.map((month) => Math.max(month.income, month.prevYearIncome)));

  const netYAxisLabels = [axisLabel(maxNet), axisLabel(maxNet / 2), '', `${currencySymbol}0`, `-${axisLabel(maxNet / 2)}`];
  const spendYAxisLabels = [axisLabel(maxSpend), axisLabel(maxSpend / 2), axisLabel(maxSpend / 4), `${currencySymbol}0`, ''];
  const incomeYAxisLabels = [axisLabel(maxIncome), axisLabel(maxIncome / 2), axisLabel(maxIncome / 4), `${currencySymbol}0`, ''];

  const handleBarInteraction = (idx: number) => {
    if (activeInspectorIdx === idx) {
      setActiveInspectorIdx(null);
    } else {
      setActiveInspectorIdx(idx);
    }
  };

  const handleViewMore = useCallback((type: 'spend' | 'income' | 'net') => {
    const month = activeData.month;
    const year = activeData.year;
    // Link to transactions with a filter for the selected month/year
    // Note: This assumes the Transactions page can handle these filters.
    navigate(`/transactions?viewMode=${type === 'net' ? 'transaction' : 'item'}&month=${month}&year=${year}`);
  }, [navigate, activeData]);

  return (
    <div className="flex-1 flex flex-col font-manrope overflow-hidden text-white bg-[#010810]">
      <div className="flex-1 overflow-y-auto p-4 md:p-8 max-w-[1440px] mx-auto w-full space-y-6 md:space-y-8">
        {loading && (
          <div className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.03] px-4 py-2 text-[11px] font-black text-white/50 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
            SYNCHRONIZING FINANCIAL DATA...
          </div>
        )}

        <ChartFrame
          title="Net income"
          value={effectiveHoverIdx !== null ? activeData.netIncome : currPeriodNet}
          pct={effectiveHoverIdx !== null ? getPct(activeData.netIncome, activeData.prevYearNet) : getPct(currPeriodNet, prevPeriodNet)}
          vsValue={effectiveHoverIdx !== null ? activeData.prevYearNet : prevPeriodNet}
          vsLabel={effectiveHoverIdx !== null ? `${activeData.month} ${activeData.year - 1}` : compareLabel}
          yAxisLabels={netYAxisLabels}
          periodLabel={periodLabel}
          valueColor="text-green-400"
          formatValue={formatValue}
          zeroLabel={`${currencySymbol}0`}
          onViewMore={() => handleViewMore('net')}
        >
          <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" viewBox="0 0 1000 200" preserveAspectRatio="none">
            <defs>
              <linearGradient id="netGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(34, 197, 94, 0.2)" />
                <stop offset="100%" stopColor="rgba(34, 197, 94, 0)" />
              </linearGradient>
            </defs>
            <path
              d={data
                .map((month, i) => {
                  const x = (i / (data.length - 1)) * 1000;
                  const y = 120 - (month.prevYearNet / maxNet) * 60;
                  return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                })
                .join(' ')}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="2"
              strokeDasharray="8 8"
            />
          </svg>

          {data.map((month, i) => {
            const barHeight = Math.max(4, Math.min(60, (Math.abs(month.netIncome) / maxNet) * 60));
            const isHovered = effectiveHoverIdx === i;
            const isNow = i === nowMonth;
            
            return (
              <div
                key={month.month}
                className="group relative flex-1 flex flex-col items-center select-none cursor-pointer"
                onMouseEnter={() => !activeInspectorIdx && setGlobalHoverIdx(i)}
                onMouseLeave={() => !activeInspectorIdx && setGlobalHoverIdx(null)}
                onClick={() => handleBarInteraction(i)}
              >
                <div className={`absolute inset-0 -top-2 -bottom-2 bg-white/[0.04] rounded-xl transition-all duration-300 mx-0.5 ${isHovered ? 'opacity-100' : 'opacity-0'}`} />
                <NowIndicator monthIdx={i} nowMonth={nowMonth} />
                
                <div
                  className={`relative w-2 md:w-3 rounded-full transition-all duration-500 z-10 ${month.netIncome >= 0 ? 'bg-gradient-to-t from-green-600 to-green-400' : 'bg-gradient-to-b from-red-600 to-red-400'} ${isHovered ? 'scale-x-125 scale-y-110 shadow-[0_0_15px_rgba(34,197,94,0.3)]' : ''}`}
                  style={{ height: `${barHeight}px`, marginBottom: month.netIncome >= 0 ? '40px' : 'auto', marginTop: month.netIncome < 0 ? '40px' : 'auto' }}
                />
                
                <span className={`mt-3 text-[9px] font-black tracking-widest transition-colors duration-300 ${isHovered || isNow ? 'text-white' : 'text-[#4e617d]'}`}>{month.month}</span>
              </div>
            );
          })}
        </ChartFrame>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 lg:gap-10">
          <ChartFrame
            title="Spend"
            value={effectiveHoverIdx !== null ? activeData.spend : currPeriodSpend}
            pct={effectiveHoverIdx !== null ? getPct(activeData.spend, activeData.prevYearSpend) : getPct(currPeriodSpend, prevPeriodSpend)}
            vsValue={effectiveHoverIdx !== null ? activeData.prevYearSpend : prevPeriodSpend}
            vsLabel={effectiveHoverIdx !== null ? `${activeData.month} ${activeData.year - 1}` : compareLabel}
            yAxisLabels={spendYAxisLabels}
            periodLabel={periodLabel}
            formatValue={formatValue}
            zeroLabel={`${currencySymbol}0`}
            onViewMore={() => handleViewMore('spend')}
          >
            <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" viewBox="0 0 1000 200" preserveAspectRatio="none">
              <path
                d={data
                  .map((month, i) => {
                    const x = (i / (data.length - 1)) * 1000;
                    const y = 160 - (month.prevYearSpend / maxSpend) * 100;
                    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="2"
                strokeDasharray="8 8"
              />
            </svg>

            {data.map((month, i) => {
              const isHovered = effectiveHoverIdx === i;
              const isInspected = activeInspectorIdx === i;

              return (
                <div
                  key={month.month}
                  className="group relative flex-1 flex flex-col items-center select-none cursor-pointer"
                  onMouseEnter={() => !activeInspectorIdx && setGlobalHoverIdx(i)}
                  onMouseLeave={() => !activeInspectorIdx && setGlobalHoverIdx(null)}
                  onClick={() => handleBarInteraction(i)}
                >
                  <div className={`absolute inset-0 -top-4 -bottom-4 bg-white/[0.04] rounded-xl transition-all duration-300 mx-0.5 ${isHovered ? 'opacity-100' : 'opacity-0'}`} />
                  <NowIndicator monthIdx={i} nowMonth={nowMonth} />

                  {(isHovered || isInspected) && month.spend > 0 && (
                    <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-6 z-[100] pointer-events-none transition-all duration-300 animate-in fade-in zoom-in slide-in-from-bottom-2">
                      <div className="bg-[#0a0f1a]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-[0_25px_60px_rgba(0,0,0,0.6)] p-5 w-64 ring-1 ring-white/5">
                        <div className="flex justify-between items-center mb-4">
                          <span className="text-[12px] font-black text-white tracking-tight">{month.month} {month.year}</span>
                          <span className="text-[12px] font-black text-white tabular-nums">{formatValue(month.spend)}</span>
                        </div>

                        <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent w-full mb-4" />

                        <div className="space-y-2.5 max-h-[180px] overflow-y-auto pr-1 custom-scrollbar">
                          {month.spendBreakdown.map((item) => (
                            <div key={item.label} className="flex items-center justify-between group/item">
                              <div className="flex items-center gap-2.5">
                                <div className="w-2 h-2 rounded-full shadow-sm" style={{ backgroundColor: item.color }} />
                                {item.emoji && <span className="text-[14px]">{item.emoji}</span>}
                                <span className="text-[11px] font-bold text-[#8a94a6] group-hover/item:text-white transition-colors truncate max-w-[100px]">{item.label}</span>
                              </div>
                              <span className="text-[11px] font-black text-white/90 tabular-nums">{formatValue(item.amount)}</span>
                            </div>
                          ))}
                        </div>
                        {isInspected && (
                          <div className="mt-4 pt-3 border-t border-white/5 flex justify-center">
                            <span className="text-[9px] font-black text-blue-400 uppercase tracking-widest animate-pulse">Tap again to close</span>
                          </div>
                        )}
                      </div>
                      <div className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[8px] border-t-white/10 mx-auto" />
                    </div>
                  )}

                  <div className="flex flex-col-reverse w-2.5 md:w-3.5 gap-0.5 z-10 transition-all mb-10">
                    {month.spendBreakdown.map((item) => (
                      <div
                        key={item.label}
                        className="rounded-[2px] transition-all hover:brightness-125"
                        style={{ height: `${Math.max(2, (item.amount / maxSpend) * 80)}px`, backgroundColor: item.color }}
                      />
                    ))}
                  </div>
                  <span className={`mt-2 text-[9px] font-black tracking-widest transition-colors ${isHovered ? 'text-white' : 'text-[#4e617d]'}`}>{month.month}</span>
                </div>
              );
            })}
          </ChartFrame>

          <ChartFrame
            title="Income"
            value={effectiveHoverIdx !== null ? activeData.income : currPeriodIncome}
            pct={effectiveHoverIdx !== null ? getPct(activeData.income, activeData.prevYearIncome) : getPct(currPeriodIncome, prevPeriodIncome)}
            vsValue={effectiveHoverIdx !== null ? activeData.prevYearIncome : prevPeriodIncome}
            vsLabel={effectiveHoverIdx !== null ? `${activeData.month} ${activeData.year - 1}` : compareLabel}
            yAxisLabels={incomeYAxisLabels}
            periodLabel={periodLabel}
            valueColor="text-green-400"
            formatValue={formatValue}
            zeroLabel={`${currencySymbol}0`}
            onViewMore={() => handleViewMore('income')}
          >
            <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" viewBox="0 0 1000 200" preserveAspectRatio="none">
              <path
                d={data
                  .map((month, i) => {
                    const x = (i / (data.length - 1)) * 1000;
                    const y = 160 - (month.prevYearIncome / maxIncome) * 100;
                    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="rgba(34, 197, 94, 0.08)"
                strokeWidth="2"
                strokeDasharray="6 6"
              />
            </svg>

            {data.map((month, i) => {
              const isHovered = effectiveHoverIdx === i;
              
              return (
                <div
                  key={month.month}
                  className="group relative flex-1 flex flex-col items-center select-none cursor-pointer"
                  onMouseEnter={() => !activeInspectorIdx && setGlobalHoverIdx(i)}
                  onMouseLeave={() => !activeInspectorIdx && setGlobalHoverIdx(null)}
                  onClick={() => handleBarInteraction(i)}
                >
                  <div className={`absolute inset-0 -top-4 -bottom-4 bg-white/[0.04] rounded-xl transition-all duration-300 mx-0.5 ${isHovered ? 'opacity-100' : 'opacity-0'}`} />
                  <NowIndicator monthIdx={i} nowMonth={nowMonth} />
                  <div
                    className={`relative w-2 md:w-3 rounded-full bg-gradient-to-t from-blue-600 to-blue-400 transition-all duration-500 z-10 ${isHovered ? 'scale-x-125 scale-y-110 shadow-[0_0_15px_rgba(59,130,246,0.3)]' : ''}`}
                    style={{ height: `${Math.max(4, (month.income / maxIncome) * 80)}px`, marginBottom: '40px' }}
                  />
                  <span className={`mt-2 text-[9px] font-black tracking-widest transition-colors ${isHovered ? 'text-white' : 'text-[#4e617d]'}`}>{month.month}</span>
                </div>
              );
            })}
          </ChartFrame>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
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
const BREAKDOWN_COLORS = ['#3b82f6', '#fbbf24', '#ff2d55', '#22c55e', '#a855f7', '#ec4899', '#14b8a6', '#f97316'];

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
      .slice(0, 6);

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
}) {
  return (
    <div className={`bg-[#080b14] border border-[#1e293b] rounded-2xl p-4 md:p-5 relative overflow-visible ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 relative z-0">
        <div>
          <p className="app-text-label !text-[#a1a1a1] mb-1 !text-[10px] uppercase tracking-wider">{title}</p>
          <div className="flex flex-col md:flex-row md:items-baseline gap-2">
            <h3 className={`app-text-title font-black ${valueColor} text-[20px] md:text-[24px] lg:text-[28px] leading-none`}>
              {formatValue(value)}
            </h3>
            <p className="app-text-data !text-[#4e617d] !text-[10px] uppercase font-bold">{periodLabel}</p>
          </div>
          {pct !== undefined && vsValue !== undefined && (
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <div className={`flex items-center gap-1 h-5 px-1.5 rounded-md app-text-data !text-[9px] font-black ${pct > 0 ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                <span className="material-symbols-outlined text-[12px]">{pct > 0 ? 'trending_up' : 'trending_down'}</span>
                {Math.abs(pct).toFixed(2)}%
              </div>
              <span className="app-text-data !text-[#4e617d] !text-[9px] whitespace-nowrap">
                vs <span className="text-[#a1a1a1] font-semibold">{formatValue(vsValue)}</span> in {vsLabel}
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
        <div className="absolute left-0 top-0 bottom-0 flex flex-col justify-between py-1 pointer-events-none z-10">
          {yAxisLabels.map((lbl, idx) => (
            <span key={idx} className="app-text-data !text-[#4e617d] !text-[8px] md:text-[9px] font-bold">{lbl}</span>
          ))}
        </div>

        <div className="absolute inset-0 flex flex-col justify-between py-2 pointer-events-none ml-8">
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/10 w-full relative">
            <span className="absolute -left-1 text-[9px] font-black text-[#4e617d] -translate-y-1/2">{zeroLabel}</span>
          </div>
          <div className="border-t border-white/[0.03] w-full" />
        </div>

        <div className="flex-1 ml-8 flex items-end justify-between relative px-2">{children}</div>
      </div>
    </div>
  );
}

function NowIndicator({ monthIdx, nowMonth }: { monthIdx: number; nowMonth: number }) {
  if (monthIdx !== nowMonth) return null;
  return (
    <div className="absolute top-[-20px] bottom-0 w-[1px] border-l border-dashed border-white/20 flex flex-col items-center pointer-events-none z-20">
      <div className="bg-[#1e293b] text-[9px] font-black px-1.5 py-0.5 rounded border border-white/10 text-[#a1a1a1] mb-1">Now</div>
    </div>
  );
}

export default function CashFlow() {
  const location = useLocation();
  const { currentEnvironmentId } = useEnvironment();
  const { currencyCode } = useCurrency();
  const [transactions, setTransactions] = useState<ApiTransactionResponse[]>([]);
  const [itemDetailsByTransaction, setItemDetailsByTransaction] = useState<ItemDetailsMap>(new Map());
  const [loading, setLoading] = useState(false);
  const [globalHoverIdx, setGlobalHoverIdx] = useState<number | null>(null);
  const [localHoverIdx, setLocalHoverIdx] = useState<number | null>(null);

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

  const activeIdxForData = globalHoverIdx !== null ? globalHoverIdx : nowMonth;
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

  return (
    <div className="flex-1 flex flex-col font-manrope overflow-hidden text-white bg-[#010810]">
      <div className="flex-1 overflow-y-auto p-4 md:p-6 max-w-[1600px] mx-auto w-full space-y-4">
        {loading && (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-[12px] font-bold text-white/70">
            Loading cashflow from database...
          </div>
        )}

        <ChartFrame
          title="Net income"
          value={globalHoverIdx !== null ? activeData.netIncome : currPeriodNet}
          pct={globalHoverIdx !== null ? getPct(activeData.netIncome, activeData.prevYearNet) : getPct(currPeriodNet, prevPeriodNet)}
          vsValue={globalHoverIdx !== null ? activeData.prevYearNet : prevPeriodNet}
          vsLabel={globalHoverIdx !== null ? `${activeData.month} ${activeData.year - 1}` : compareLabel}
          yAxisLabels={netYAxisLabels}
          periodLabel={periodLabel}
          valueColor="text-[#22c55e]"
          formatValue={formatValue}
          zeroLabel={`${currencySymbol}0`}
        >
          <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" viewBox="0 0 1000 200" preserveAspectRatio="none">
            <path
              d={data
                .map((month, i) => {
                  const x = (i / (data.length - 1)) * 1000;
                  const y = 120 - (month.prevYearNet / maxNet) * 60;
                  return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                })
                .join(' ')}
              fill="none"
              stroke="rgba(255,255,255,0.15)"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
          </svg>

          {data.map((month, i) => {
            const barHeight = Math.max(2, Math.min(60, (Math.abs(month.netIncome) / maxNet) * 60));
            return (
              <div
                key={month.month}
                className="group relative flex-1 flex flex-col items-center select-none cursor-pointer"
                onMouseEnter={() => setGlobalHoverIdx(i)}
                onMouseLeave={() => setGlobalHoverIdx(null)}
              >
                <div className={`absolute inset-0 -top-2 -bottom-2 bg-white/[0.03] rounded-lg transition-opacity mx-0.5 ${globalHoverIdx === i ? 'opacity-100' : 'opacity-0'}`} />
                <NowIndicator monthIdx={i} nowMonth={nowMonth} />
                <div
                  className={`relative w-2 rounded-sm transition-all duration-300 z-10 ${month.netIncome >= 0 ? 'bg-[#22c55e]' : 'bg-[#ef4444]'} ${globalHoverIdx === i ? 'w-4 scale-y-105' : 'hover:w-4'}`}
                  style={{ height: `${barHeight}px`, marginBottom: month.netIncome >= 0 ? '40px' : 'auto', marginTop: month.netIncome < 0 ? '40px' : 'auto' }}
                />
                <span className={`mt-1.5 app-text-label !text-[8.5px] !tracking-wider transition-colors ${globalHoverIdx === i ? 'text-white' : 'text-[#4e617d]'}`}>{month.month}</span>
              </div>
            );
          })}
        </ChartFrame>

        <div className="grid grid-cols-2 gap-4 md:gap-6 lg:gap-8">
          <ChartFrame
            title="Spend"
            value={globalHoverIdx !== null ? activeData.spend : currPeriodSpend}
            pct={globalHoverIdx !== null ? getPct(activeData.spend, activeData.prevYearSpend) : getPct(currPeriodSpend, prevPeriodSpend)}
            vsValue={globalHoverIdx !== null ? activeData.prevYearSpend : prevPeriodSpend}
            vsLabel={globalHoverIdx !== null ? `${activeData.month} ${activeData.year - 1}` : compareLabel}
            yAxisLabels={spendYAxisLabels}
            periodLabel={periodLabel}
            formatValue={formatValue}
            zeroLabel={`${currencySymbol}0`}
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
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="1.5"
                strokeDasharray="6 6"
              />
            </svg>

            {data.map((month, i) => (
              <div
                key={month.month}
                className="group relative flex-1 flex flex-col items-center select-none cursor-pointer"
                onMouseEnter={() => {
                  setGlobalHoverIdx(i);
                  setLocalHoverIdx(i);
                }}
                onMouseLeave={() => {
                  setGlobalHoverIdx(null);
                  setLocalHoverIdx(null);
                }}
              >
                <div className={`absolute inset-0 -top-4 -bottom-4 bg-white/[0.03] rounded-lg transition-opacity mx-0.5 ${globalHoverIdx === i ? 'opacity-100' : 'opacity-0'}`} />
                <NowIndicator monthIdx={i} nowMonth={nowMonth} />

                {month.spend > 0 && localHoverIdx === i && (
                  <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-4 z-[100] pointer-events-none transition-all duration-200 origin-bottom">
                    <div className="bg-[#0a1425] border border-[#1e293b] rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] p-5 w-64">
                      <div className="flex justify-between items-center mb-4">
                        <span className="text-[13px] font-black text-white">{month.month} {month.year}</span>
                        <span className="text-[13px] font-black text-white">{formatValue(month.spend)}</span>
                      </div>

                      <div className="h-[1px] bg-white/[0.08] w-full mb-4" />

                      <div className="space-y-3">
                        {month.spendBreakdown.map((item) => (
                          <div key={item.label} className="flex items-center justify-between group/item">
                            <div className="flex items-center gap-2.5">
                              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.color }} />
                              {item.emoji && <span className="text-[14px]">{item.emoji}</span>}
                              <span className="text-[12px] font-bold text-[#8a94a6] group-hover/item:text-white transition-colors">{item.label}</span>
                            </div>
                            <span className="text-[12px] font-black text-white/90">{formatValue(item.amount)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-[#1e293b] mx-auto" />
                  </div>
                )}

                <div className="flex flex-col-reverse w-2.5 gap-0.5 z-10 transition-all" style={{ marginBottom: '40px' }}>
                  {month.spendBreakdown.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-sm"
                      style={{ height: `${Math.max(1, (item.amount / maxSpend) * 60)}px`, backgroundColor: item.color }}
                    />
                  ))}
                </div>
                <span className={`mt-2 app-text-label !text-[9px] transition-colors ${globalHoverIdx === i ? 'text-white' : 'text-[#4e617d]'}`}>{month.month}</span>
              </div>
            ))}
          </ChartFrame>

          <ChartFrame
            title="Income"
            value={globalHoverIdx !== null ? activeData.income : currPeriodIncome}
            pct={globalHoverIdx !== null ? getPct(activeData.income, activeData.prevYearIncome) : getPct(currPeriodIncome, prevPeriodIncome)}
            vsValue={globalHoverIdx !== null ? activeData.prevYearIncome : prevPeriodIncome}
            vsLabel={globalHoverIdx !== null ? `${activeData.month} ${activeData.year - 1}` : compareLabel}
            yAxisLabels={incomeYAxisLabels}
            periodLabel={periodLabel}
            valueColor="text-[#22c55e]"
            formatValue={formatValue}
            zeroLabel={`${currencySymbol}0`}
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
                stroke="#22c55e"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                className="opacity-10"
              />
            </svg>

            {data.map((month, i) => (
              <div
                key={month.month}
                className="group relative flex-1 flex flex-col items-center select-none cursor-pointer"
                onMouseEnter={() => setGlobalHoverIdx(i)}
                onMouseLeave={() => setGlobalHoverIdx(null)}
              >
                <div className={`absolute inset-0 -top-4 -bottom-4 bg-white/[0.03] rounded-lg transition-opacity mx-0.5 ${globalHoverIdx === i ? 'opacity-100' : 'opacity-0'}`} />
                <NowIndicator monthIdx={i} nowMonth={nowMonth} />
                <div
                  className={`relative w-2 rounded-sm bg-[#3b82f6] transition-all z-10 ${globalHoverIdx === i ? 'w-4 scale-y-105' : 'hover:w-4'}`}
                  style={{ height: `${Math.max(2, (month.income / maxIncome) * 60)}px`, marginBottom: '40px' }}
                />
                <span className={`mt-2 app-text-label !text-[9px] transition-colors ${globalHoverIdx === i ? 'text-white' : 'text-[#4e617d]'}`}>{month.month}</span>
              </div>
            ))}
          </ChartFrame>
        </div>
      </div>
    </div>
  );
}

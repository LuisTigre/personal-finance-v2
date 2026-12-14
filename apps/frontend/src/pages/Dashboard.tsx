import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import TopCategoriesCard from '../components/Dashboard/TopCategoriesCard';
import NetCashFlowCard from '../components/Dashboard/NetCashFlowCard';
import NetWorthCard from '../components/Dashboard/NetWorthCard';
import FollowTheLineCard from '../components/Dashboard/FollowTheLineCard';
import type { CategoryBudget, CashFlowData, NetWorthData, FollowTheLineData } from '../types/dashboard';
import PanelDivider from '../components/PanelDivider';
import TransactionsReviewWidget from '../components/Transactions/TransactionsReviewWidget';
import { useEnvironment } from '../contexts/EnvironmentContext';
import categoryService from '../api/categoryService';
import { useTransactions } from '../contexts/TransactionsContext';
import { getTransactionDetails, listTransactions, type ApiTransactionResponse } from '../api/transactionService';
import { resolveCategoryClass, resolveCategoryEmoji } from '../lib/transactions';
import { formatMoney } from '../lib/currency';
import { fetchAccounts } from '../api/accountService';

// ─── Constants & Types ────────────────────────────────────────────────────────
const MAX_TOP_CATEGORIES = 6;

const CASH_FLOW_DATA: CashFlowData = {
  netValue: -496.05,
  changePercent: 178.17,
  comparisonValue: 634.50,
  comparisonPeriod: 'Oct 1 - Oct 7, 2025',
  income: 27.00,
  spend: 523.05,
};

const DEFAULT_NET_WORTH_DATA: NetWorthData = {
  assets: {
    label: 'Assets',
    value: 0,
    changePercent: 0,
    trend: 'up',
    color: '#3b82f6',
  },
  debt: {
    label: 'Debt',
    value: 0,
    changePercent: 0,
    trend: 'down',
    color: '#ff7e33',
  },
  assetPath: "M0,80 L400,80 L420,40 L500,40",
  debtPath: "M0,85 L500,85",
};

const DEFAULT_FOLLOW_THE_LINE_DATA: FollowTheLineData = {
  title: "Follow the line",
  description: "Start your day with a quick look at your spending line, pending refunds, and upcoming bills.",
  statusText: "$125 under",
  benchmarkPath: "M0,105 L400,35",
  actualPath: "M0,108 L30,95 L50,105 L80,100 L115,75 L140,110 L170,115 L210,95 L250,100 L300,75 L340,45 L370,45 400,40",
};

function buildLinePath(series: number[]): string {
  const max = Math.max(1, ...series);
  return series
    .map((value, index) => {
      const x = (index / (series.length - 1)) * 400;
      const y = 108 - (value / max) * 68;
      return `${index === 0 ? 'M' : 'L'} ${Number(x.toFixed(1))},${Number(y.toFixed(1))}`;
    })
    .join(' ');
}

function buildFollowTheLineData(
  transactions: ApiTransactionResponse[],
  currencyCode: string,
): FollowTheLineData {
  const now = new Date();
  const thisYear = now.getFullYear();
  const thisMonth = now.getMonth();
  const today = now.getDate();

  const prevMonthDate = new Date(thisYear, thisMonth - 1, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth();

  const thisMonthDays = new Date(thisYear, thisMonth + 1, 0).getDate();
  const prevMonthDays = new Date(prevYear, prevMonth + 1, 0).getDate();

  const checkpoints = Array.from({ length: 12 }, (_, index) => {
    return Math.min(thisMonthDays, Math.max(1, Math.round(((index + 1) / 12) * thisMonthDays)));
  });

  const currentSpendByDay = new Array(thisMonthDays + 1).fill(0);
  const prevSpendByDay = new Array(prevMonthDays + 1).fill(0);

  transactions.forEach((tx) => {
    if (tx.type !== 'EXPENSE') return;
    const date = new Date(tx.transactionDate);
    if (Number.isNaN(date.getTime())) return;
    const amount = Math.abs(Number(tx.amount) || 0);

    if (date.getFullYear() === thisYear && date.getMonth() === thisMonth) {
      currentSpendByDay[date.getDate()] += amount;
    }

    if (date.getFullYear() === prevYear && date.getMonth() === prevMonth) {
      prevSpendByDay[date.getDate()] += amount;
    }
  });

  for (let day = 1; day <= thisMonthDays; day += 1) {
    currentSpendByDay[day] += currentSpendByDay[day - 1];
  }

  for (let day = 1; day <= prevMonthDays; day += 1) {
    prevSpendByDay[day] += prevSpendByDay[day - 1];
  }

  const currentSeries = checkpoints.map((day) => currentSpendByDay[day] || 0);
  const benchmarkSeries = checkpoints.map((day) => {
    const mappedPrevDay = Math.min(prevMonthDays, Math.max(1, Math.round((day / thisMonthDays) * prevMonthDays)));
    return prevSpendByDay[mappedPrevDay] || 0;
  });

  const currentToDate = currentSpendByDay[Math.min(today, thisMonthDays)] || 0;
  const mappedPrevToday = Math.min(prevMonthDays, Math.max(1, Math.round((Math.min(today, thisMonthDays) / thisMonthDays) * prevMonthDays)));
  const benchmarkToDate = prevSpendByDay[mappedPrevToday] || 0;
  const delta = benchmarkToDate - currentToDate;

  const statusText = `${formatMoney(Math.abs(delta), currencyCode, { maximumFractionDigits: 0 })} ${delta >= 0 ? 'under' : 'over'}`;

  return {
    ...DEFAULT_FOLLOW_THE_LINE_DATA,
    statusText,
    benchmarkPath: buildLinePath(benchmarkSeries),
    actualPath: buildLinePath(currentSeries),
  };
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
        <span className="app-text-label !text-[#22c55e]">$100 under</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const { groups, loading: transactionsLoading, bulkUpdateTransactions } = useTransactions();
  const [topCategories, setTopCategories] = useState<CategoryBudget[]>([]);
  const [netWorthData, setNetWorthData] = useState<NetWorthData>(DEFAULT_NET_WORTH_DATA);
  const [followTheLineData, setFollowTheLineData] = useState<FollowTheLineData>(DEFAULT_FOLLOW_THE_LINE_DATA);
  const [reviewItems, setReviewItems] = useState<Array<{
    id: string;
    parentId: string;
    merchant: string;
    merchantAcronym?: string;
    merchantLogoUrl?: string;
    category: string;
    categoryEmoji: string;
    categoryClass: string;
    amount: string;
    transactionDate: string;
    dateLabel: string;
  }>>([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const baseCurrency = currentEnvironment?.baseCurrency || 'PLN';

  const percentChange = (current: number, previous: number): number => {
    if (previous === 0) {
      if (current === 0) return 0;
      return 100;
    }
    return ((current - previous) / Math.abs(previous)) * 100;
  };

  const accountEffect = (tx: ApiTransactionResponse, accountId: string): number => {
    const amount = Math.abs(Number(tx.amount) || 0);
    if (tx.type === 'TRANSFER') {
      if (tx.fromAccountId === accountId) return -amount;
      if (tx.toAccountId === accountId) return amount;
      return 0;
    }

    if (tx.accountId !== accountId) return 0;
    return tx.type === 'INCOME' ? amount : -amount;
  };

  useEffect(() => {
    let isCancelled = false;

    const loadReviewItems = async () => {
      if (!currentEnvironmentId) {
        setReviewItems([]);
        return;
      }

      const unreviewedExpenseParents = groups
        .flatMap((group) => group.items.map((item) => ({ item, dateLabel: group.dateLabel })))
        .filter(({ item }) => !item.isReviewed && item.type === 'EXPENSE' && !item.income)
        .sort((left, right) => {
          const leftTime = new Date(left.item.transactionDate || left.item.date).getTime();
          const rightTime = new Date(right.item.transactionDate || right.item.date).getTime();
          return rightTime - leftTime;
        });

      if (unreviewedExpenseParents.length === 0) {
        setReviewItems([]);
        return;
      }

      setReviewLoading(true);
      try {
        const expanded = await Promise.all(
          unreviewedExpenseParents.map(async ({ item, dateLabel }) => {
            const transactionDate = item.transactionDate || item.date;

            if (item.isItemized && (item.itemCount ?? 0) > 0) {
              try {
                const details = await getTransactionDetails(currentEnvironmentId, item.id);
                if ((details.items || []).length > 0) {
                  return details.items.map((child, index) => {
                    const category = ((child.categoryName || item.category || '').toUpperCase() || 'UNCATEGORIZED');
                    const currency = item.currency || baseCurrency;
                    return {
                      id: `${item.id}::${child.id || index}`,
                      parentId: item.id,
                      merchant: (child.name || item.merchant).trim(),
                      merchantAcronym: item.merchantAcronym,
                      merchantLogoUrl: item.merchantLogoUrl,
                      category,
                      categoryEmoji: child.categoryEmoji || item.categoryEmoji || resolveCategoryEmoji(category),
                      categoryClass: resolveCategoryClass(category) || item.categoryClass || 'bg-white/5 text-[#486e9e]',
                      amount: formatMoney(Math.abs(Number(child.amount) || 0), currency, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }),
                      transactionDate,
                      dateLabel,
                    };
                  });
                }
              } catch (detailsError) {
                console.error(`Failed to load itemized transaction details for ${item.id}:`, detailsError);
              }
            }

            return [{
              id: item.id,
              parentId: item.id,
              merchant: item.merchant,
              merchantAcronym: item.merchantAcronym,
              merchantLogoUrl: item.merchantLogoUrl,
              category: item.category,
              categoryEmoji: item.categoryEmoji || resolveCategoryEmoji(item.category || ''),
              categoryClass: item.categoryClass || resolveCategoryClass(item.category || ''),
              amount: item.amount,
              transactionDate,
              dateLabel,
            }];
          }),
        );

        if (isCancelled) return;

        const flat = expanded
          .flat()
          .sort((left, right) => new Date(right.transactionDate).getTime() - new Date(left.transactionDate).getTime())
          .slice(0, 6);

        setReviewItems(flat);
      } finally {
        if (!isCancelled) {
          setReviewLoading(false);
        }
      }
    };

    void loadReviewItems();

    return () => {
      isCancelled = true;
    };
  }, [groups, currentEnvironmentId, baseCurrency]);

  const reviewDateLabel = reviewItems[0]?.dateLabel;
  const reviewCount = reviewItems.length;

  const handleMarkReview = () => {
    if (reviewCount === 0) return;
    const parentIds = Array.from(new Set(reviewItems.map((item) => item.parentId)));
    bulkUpdateTransactions(
      parentIds,
      { isReviewed: true },
    );
  };

  useEffect(() => {
    if (!currentEnvironmentId) {
      setTopCategories([]);
      setNetWorthData(DEFAULT_NET_WORTH_DATA);
      setFollowTheLineData(DEFAULT_FOLLOW_THE_LINE_DATA);
      return;
    }

    let isCancelled = false;

    const loadTopCategories = async () => {
      try {
        const [categories, accounts, transactionResponse] = await Promise.all([
          categoryService.listCategorySummaries(currentEnvironmentId),
          fetchAccounts(currentEnvironmentId),
          listTransactions(currentEnvironmentId, { status: 'POSTED' }),
        ]);

        const mapped: CategoryBudget[] = categories
          .filter((category) => category.type === 'EXPENSE' && category.active)
          .map((category) => ({
            label: category.name,
            spent: category.spent,
            budget: category.budget,
            emoji: category.emoji || '❓',
            color: category.color || '#4e617d',
          }))
          .sort((a, b) => b.spent - a.spent)
          .slice(0, MAX_TOP_CATEGORIES);

        if (!isCancelled) {
          setTopCategories(mapped);

          const assetAccounts = accounts.filter((account) => account.accountCategory !== 'CREDIT_CARDS');
          const debtAccounts = accounts.filter((account) => account.accountCategory === 'CREDIT_CARDS');

          const rangeStart = new Date();
          rangeStart.setMonth(rangeStart.getMonth() - 3);
          const rangeStartTs = rangeStart.getTime();

          const filteredTransactions = (transactionResponse.items || []).filter(
            (tx) => new Date(tx.transactionDate).getTime() >= rangeStartTs,
          );

          const accountDeltaById = new Map<string, number>();
          accounts.forEach((account) => accountDeltaById.set(account.id, 0));

          filteredTransactions.forEach((tx) => {
            accounts.forEach((account) => {
              const effect = accountEffect(tx, account.id);
              if (effect !== 0) {
                accountDeltaById.set(account.id, (accountDeltaById.get(account.id) || 0) + effect);
              }
            });
          });

          const currentAssets = assetAccounts.reduce((sum, account) => sum + account.balance, 0);
          // Card balances are negative (what is owed); debt is shown as the amount owed.
          const creditSum = debtAccounts.reduce((sum, account) => sum + account.balance, 0);
          const currentDebt = Math.abs(Math.min(0, creditSum));

          const assetDelta = assetAccounts.reduce((sum, account) => sum + (accountDeltaById.get(account.id) || 0), 0);
          const debtDelta = debtAccounts.reduce((sum, account) => sum + (accountDeltaById.get(account.id) || 0), 0);

          const startAssets = currentAssets - assetDelta;
          const startDebt = Math.abs(Math.min(0, creditSum - debtDelta));

          setNetWorthData({
            assets: {
              label: 'Assets',
              value: currentAssets,
              changePercent: percentChange(currentAssets, startAssets),
              trend: currentAssets >= startAssets ? 'up' : 'down',
              color: '#3b82f6',
            },
            debt: {
              label: 'Debt',
              value: currentDebt,
              changePercent: percentChange(currentDebt, startDebt),
              trend: currentDebt <= startDebt ? 'down' : 'up',
              color: '#ff7e33',
            },
            assetPath: 'M0,80 L400,80 L420,40 L500,40',
            debtPath: 'M0,85 L500,85',
          });

          setFollowTheLineData(buildFollowTheLineData(transactionResponse.items || [], baseCurrency));
        }
      } catch (error) {
        console.error('Failed to load dashboard top categories:', error);
        if (!isCancelled) {
          setTopCategories([]);
          setNetWorthData(DEFAULT_NET_WORTH_DATA);
          setFollowTheLineData(DEFAULT_FOLLOW_THE_LINE_DATA);
        }
      }
    };

    void loadTopCategories();

    return () => {
      isCancelled = true;
    };
  }, [currentEnvironmentId, baseCurrency]);

  return (
    /* Mobile: scrollable. Desktop (lg+): fills viewport, no scroll */
    <div className="flex-1 min-h-0 bg-[#010810] font-manrope
                    overflow-y-auto lg:overflow-hidden
                    flex flex-col
                    px-3 py-3 pb-24
                    md:px-5 md:py-4 md:pb-4
                    lg:px-5 lg:py-4 lg:pb-4">

      <div className="mx-auto max-w-[1400px] w-full
                      flex-none lg:flex-1 lg:min-h-0 flex flex-col
                      gap-3 lg:gap-3">

        {/* TOP ROW: Follow the Line + Net Worth  (40% of available height on desktop) */}
        <div className="grid grid-cols-12 gap-3
                        min-h-[190px]
                        lg:flex-none lg:h-[40%]">

          {/* Monthly Spending (Follow the Line) */}
          <div className="col-span-12 lg:col-span-7 h-full">
            <FollowTheLineCard data={followTheLineData} />
          </div>

          {/* Net Worth */}
          <div className="col-span-12 lg:col-span-5 h-full">
            <NetWorthCard data={netWorthData} />
          </div>
        </div>

        {/* BOTTOM ROW: Reviews + Categories/CashFlow  (fills remaining height) */}
        <div className="grid grid-cols-12 gap-3
                        lg:flex-1 lg:min-h-0 lg:overflow-hidden">

          {/* Transactions to review */}
          <div className="col-span-12 lg:col-span-7
                          rounded-2xl border border-[#1e293b] bg-[#080b14]
                          p-4 lg:p-5
                          flex flex-col min-h-0 h-full overflow-hidden">
            <div className="mb-3 flex items-center justify-between shrink-0">
              <h3 className="app-text-title">Transactions to review</h3>
              <Link
                to="/transactions"
                state={{ preset: 'review' }}
                className="flex items-center gap-1.5 app-text-data !text-[#8a94a6] hover:text-white transition-colors"
              >
                View all
                <span className="material-symbols-outlined text-[18px]">chevron_right</span>
              </Link>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <TransactionsReviewWidget
                items={reviewItems}
                dateLabel={reviewDateLabel}
                loading={transactionsLoading || reviewLoading}
              />
            </div>
            <div className="mt-3 flex justify-end border-t border-white/[0.03] pt-3 shrink-0">
              <button
                onClick={handleMarkReview}
                disabled={reviewCount === 0}
                className="h-11 min-h-[44px] rounded-xl bg-white/[0.06] px-6 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50 app-text-title transition-all md:px-8"
              >
                Mark {reviewCount} as reviewed
              </button>
            </div>
          </div>

          {/* Right column: Top Categories + Net Cash Flow */}
          <div className="col-span-12 flex flex-col gap-3 lg:col-span-5 min-h-0 h-full">
            {/* Top Categories Card — fixed-content height */}
            <div className="shrink-0">
              <TopCategoriesCard categories={topCategories} />
            </div>

            {/* Net Cash Flow Card — fills remaining space */}
            <div className="flex-1 min-h-[200px] lg:min-h-0">
              <NetCashFlowCard />
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import TopCategoriesCard from '../components/Dashboard/TopCategoriesCard';
import NetCashFlowCard from '../components/Dashboard/NetCashFlowCard';
import NetWorthCard from '../components/Dashboard/NetWorthCard';
import FollowTheLineCard from '../components/Dashboard/FollowTheLineCard';
import type { CategoryBudget, CashFlowData, NetWorthData, FollowTheLineData } from '../types/dashboard';
import PanelDivider from '../components/PanelDivider';
import TransactionsReviewWidget from '../components/Transactions/TransactionsReviewWidget';
import { useEnvironment } from '../contexts/EnvironmentContext';
import categoryService from '../api/categoryService';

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

const NET_WORTH_DATA: NetWorthData = {
  assets: {
    label: 'Assets',
    value: 123123,
    changePercent: 906.53,
    trend: 'up',
    color: '#3b82f6',
  },
  debt: {
    label: 'Debt',
    value: 957.13,
    changePercent: 61.63,
    trend: 'down',
    color: '#ff7e33',
  },
  assetPath: "M0,80 L400,80 L420,40 L500,40",
  debtPath: "M0,85 L500,85",
};

const FOLLOW_THE_LINE_DATA: FollowTheLineData = {
  title: "Follow the line",
  description: "Start your day with a quick look at your spending line, pending refunds, and upcoming bills.",
  statusText: "$125 under",
  benchmarkPath: "M0,105 L400,35",
  actualPath: "M0,108 L30,95 L50,105 L80,100 L115,75 L140,110 L170,115 L210,95 L250,100 L300,75 L340,45 L370,45 400,40",
};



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
  const { currentEnvironmentId } = useEnvironment();
  const [topCategories, setTopCategories] = useState<CategoryBudget[]>([]);

  useEffect(() => {
    if (!currentEnvironmentId) {
      setTopCategories([]);
      return;
    }

    let isCancelled = false;

    const loadTopCategories = async () => {
      try {
        const categories = await categoryService.listCategorySummaries(currentEnvironmentId);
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
        }
      } catch (error) {
        console.error('Failed to load dashboard top categories:', error);
        if (!isCancelled) {
          setTopCategories([]);
        }
      }
    };

    void loadTopCategories();

    return () => {
      isCancelled = true;
    };
  }, [currentEnvironmentId]);

  return (
    <div className="flex-1 overflow-y-auto px-10 py-10 bg-[#010810] font-manrope">
      <div className="max-w-[1400px] mx-auto space-y-8">

        {/* TOP ROW: Spending & Net Worth */}
        <div className="grid grid-cols-12 gap-8">

          {/* Monthly Spending (Follow the Line) */}
          <div className="col-span-12 lg:col-span-7 h-[360px]">
            <FollowTheLineCard data={FOLLOW_THE_LINE_DATA} />
          </div>

          {/* Net Worth */}
          <div className="col-span-12 lg:col-span-5 h-[360px]">
            <NetWorthCard data={NET_WORTH_DATA} />
          </div>
        </div>

        {/* MIDDLE ROW: Reviews & Categories */}
        <div className="grid grid-cols-12 gap-8">
          <div className="col-span-12 lg:col-span-7 bg-[#080b14] border border-[#1e293b] rounded-2xl p-8">
            <div className="flex justify-between items-center mb-10">
              <h3 className="app-text-title">Transactions to review</h3>
              <button className="flex items-center gap-1.5 app-text-data !text-[#8a94a6] hover:text-white transition-colors">
                View all
                <span className="material-symbols-outlined text-[18px]">chevron_right</span>
              </button>
            </div>
            <TransactionsReviewWidget />
            <div className="mt-10 pt-6 border-t border-white/[0.03] flex justify-end">
              <button className="h-11 px-8 rounded-xl bg-white/[0.06] hover:bg-white/10 app-text-title transition-all">
                Mark 6 as reviewed
              </button>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-5 flex flex-col gap-8">
            {/* Top Categories Card */}
            <TopCategoriesCard categories={topCategories} />

            {/* Net Cash Flow Card (High-Fidelity Build) */}
            <div className="h-[480px]">
              <NetCashFlowCard />
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

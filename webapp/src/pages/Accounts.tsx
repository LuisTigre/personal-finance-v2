import React, { useState } from 'react';
import PanelDivider from '../components/PanelDivider';
import NetWorthChartCard from '../components/Accounts/NetWorthChartCard';
import AccountListItem from '../components/Accounts/AccountListItem';
import AccountDetailView from '../components/Accounts/AccountDetailView';
import AccountTransactionFeed from '../components/Accounts/AccountTransactionFeed';
import type { AccountRecord, AccountTransaction, AccountSummaryData } from '../types/accounts';

// ─── High-Fidelity Mock Data ──────────────────────────────────────────────────
const SUMMARY_DATA: AccountSummaryData = {
  totalNetWorth: 48100,
  netWorthChange: 36.50,
  netWorthTrend: 'up',
  netWorthPath: "M0,100 L300,100 L360,60 L400,40",
};

const ACCOUNTS: AccountRecord[] = [
  {
    id: '1',
    name: 'Sapphire Preferred',
    maskedNumber: '2524',
    connectionAge: '3 years ago',
    balance: 2983.14,
    limit: 14200,
    changePercent: 21.00,
    trend: 'up',
    sparklinePath: "M0,20 L50,20 L80,10 L100,10",
    detailChartPath: "M 0 100 L 400 100 L 700 100 L 900 20 L 1000 20",
    icon: 'credit_card',
    category: 'Credit cards'
  },
  {
    id: '2',
    name: "Jack's Apple Card",
    maskedNumber: '1236',
    connectionAge: 'Manual account',
    balance: 1112.05,
    changePercent: 10.10,
    trend: 'up',
    sparklinePath: "M0,35 L40,35 L60,15 L100,35",
    detailChartPath: "M 0 100 L 300 100 L 600 60 L 800 10 L 1000 10",
    icon: 'payments',
    category: 'Credit cards'
  },
  {
    id: '3',
    name: "Freedom Flex",
    maskedNumber: '1163',
    connectionAge: '3 years ago',
    balance: 955.41,
    changePercent: 7.07,
    trend: 'up',
    sparklinePath: "M0,30 L60,30 L100,30",
    detailChartPath: "M 0 100 L 600 100 L 900 40 L 1000 40",
    icon: 'credit_card',
    category: 'Credit cards'
  },
  {
    id: '4',
    name: "High Interest Savings",
    maskedNumber: '4688',
    connectionAge: 'Manual account',
    balance: 22034.00,
    changePercent: 82.43,
    trend: 'up',
    sparklinePath: "M0,30 L60,30 L80,10 L100,10",
    detailChartPath: "M 0 100 L 200 100 L 500 40 L 1000 30",
    icon: 'account_balance',
    category: 'Depository'
  },
  {
    id: '5',
    name: "Checking",
    maskedNumber: '1244',
    connectionAge: 'Manual account',
    balance: 13779.31,
    changePercent: 16.98,
    trend: 'up',
    sparklinePath: "M0,30 L60,30 L80,10 L100,10",
    detailChartPath: "M 0 100 L 400 100 L 800 20 L 1000 20",
    icon: 'payments',
    category: 'Depository'
  }
];

const TRANSACTIONS: AccountTransaction[] = [
  { id: 't1', date: 'Dec 12, 2025', merchant: 'Nin Hao', amount: 120.69, category: 'Restaurant', categoryEmoji: '🍱', count: 1 },
  { id: 't2', date: 'Dec 11, 2025', merchant: 'Nyct Paygo', amount: 2.75, category: 'Subway', categoryEmoji: '🚇' },
  { id: 't3', date: 'Dec 10, 2025', merchant: 'Bed-vyne Wine & Spiri', amount: 26.12, category: 'Groceries', categoryEmoji: '🍇', count: 1 },
  { id: 't4', date: 'Dec 9, 2025', merchant: 'Target', amount: 55.00, category: 'Pets', categoryEmoji: '🐶', count: 1 },
];

export default function Accounts() {
  const [selectedId, setSelectedId] = useState('1');
  const selectedAccount = ACCOUNTS.find(a => a.id === selectedId) || ACCOUNTS[0];

  const categories = ['Credit cards', 'Depository', 'Investments'] as const;

  return (
    <div className="flex flex-1 overflow-hidden bg-[#010810] font-manrope">
      
      {/* ── LEFT PANEL: Account Feed (50%) ── */}
      <div className="w-1/2 flex flex-col overflow-hidden border-r border-white/5">
        {/* Panel Header */}
        <div className="flex-shrink-0 px-8 py-8 flex justify-between items-center">
          <h2 className="text-[20px] font-extrabold text-white">Accounts</h2>
          <button className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-[#5b96f1] hover:bg-[#5b96f1]/10 transition-all">
            <span className="material-symbols-outlined text-[20px]">add</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar pt-2">
          {/* Net Worth Summary Chart */}
          <div className="px-8 mb-12">
            <NetWorthChartCard data={SUMMARY_DATA} />
          </div>

          {/* Account Lists grouped by section */}
          <div className="pb-32">
            {categories.map(cat => {
              const items = ACCOUNTS.filter(a => a.category === cat);
              if (items.length === 0) return null;

              return (
                <div key={cat} className="mb-8">
                  <div className="px-8 py-3 flex items-center gap-2 group cursor-pointer">
                    <span className="material-symbols-outlined text-[18px] text-[#4e617d]">expand_more</span>
                    <h5 className="text-[12px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px] group-hover:text-white transition-colors">
                      {cat}
                    </h5>
                    <span className="material-symbols-outlined text-[16px] text-[#486e9e] opacity-0 group-hover:opacity-100 transition-opacity ml-1">visibility</span>
                  </div>
                  
                  <div className="">
                    {items.map(acc => (
                      <AccountListItem 
                        key={acc.id}
                        account={acc}
                        isSelected={selectedId === acc.id}
                        onClick={() => setSelectedId(acc.id)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL: Account Detail (50%) ── */}
      <div className="flex-1 flex flex-col overflow-y-auto no-scrollbar bg-[#020914]/40">
        {/* Account Detail Header & Visuals */}
        <AccountDetailView account={selectedAccount} />

        {/* Transaction Feed Header */}
        <AccountTransactionFeed transactions={TRANSACTIONS} />
      </div>
    </div>
  );
}

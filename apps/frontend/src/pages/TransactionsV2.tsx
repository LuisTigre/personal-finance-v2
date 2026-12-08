/**
 * TransactionsV2 — Vixuz redesign, MOBILE ONLY visual layer.
 *
 * Route: /transactions-v2
 *
 * Phase 1 (current): renders with MOCK DATA to validate the visual design.
 * Phase 2 (next): wire to real TransactionsContext and APIs.
 *
 * Desktop layout is NOT touched — this page is mobile-first only.
 * The original /transactions page is unchanged.
 */

import { useState } from 'react';
import { TRANSACTIONS } from '../data/transactions';
import { VixuzSheet, VixuzTransactionList, VixuzHeader } from '../components/Vixuz';

// Mock summary (Phase 1 — will come from real data in Phase 2)
const MOCK_SUMMARY = {
  income:  'zł 8 000',
  spent:   'zł 3 200',
  balance: 'zł 4 800',
  balancePositive: true,
};

export default function TransactionsV2() {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const activeTransaction = activeId
    ? TRANSACTIONS.flatMap((g) => g.items).find((t) => t.id === activeId) ?? null
    : null;

  // Filter groups by search query (Phase 1 — client-side only)
  const filteredGroups = searchQuery.trim()
    ? TRANSACTIONS.map((g) => ({
        ...g,
        items: g.items.filter((t) =>
          (t.merchant + ' ' + (t.description ?? '') + ' ' + t.account)
            .toLowerCase()
            .includes(searchQuery.toLowerCase()),
        ),
      })).filter((g) => g.items.length > 0)
    : TRANSACTIONS;

  return (
    <div className="flex flex-col h-full w-full overflow-hidden font-manrope bg-[#010810]">

      {/* Vixuz Header: logo, title, +, avatar, summary, search */}
      <VixuzHeader
        summary={MOCK_SUMMARY}
        onSearch={setSearchQuery}
        searchValue={searchQuery}
      />

      {/* Feed — scrollable list below header */}
      <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain">
        <VixuzTransactionList
          groups={filteredGroups}
          activeId={activeId}
          onOpen={(id) => setActiveId(id)}
        />
      </div>

      {/* Detail bottom sheet (mobile) */}
      <VixuzSheet
        open={!!activeTransaction}
        onClose={() => setActiveId(null)}
        zIndex={150}
      >
        {activeTransaction && (
          <div className="px-5 py-4 font-manrope">
            <p className="font-extrabold text-[13px] text-white mb-1">
              {activeTransaction.description || activeTransaction.merchant}
            </p>
            <p className="text-[11px] text-white/50">{activeTransaction.account}</p>
            <p className={`font-extrabold text-[20px] mt-3 ${activeTransaction.income ? 'text-[#22c55e]' : 'text-white'}`}>
              {activeTransaction.income ? '+' : ''}{activeTransaction.amount}
            </p>
            <p className="text-[9px] text-white/30 mt-1">{activeTransaction.date}</p>
          </div>
        )}
      </VixuzSheet>

    </div>
  );
}

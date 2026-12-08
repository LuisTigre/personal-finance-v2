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
import { VixuzSheet, VixuzTransactionList } from '../components/Vixuz';

export default function TransactionsV2() {
  const [activeId, setActiveId] = useState<string | null>(null);

  const activeTransaction = activeId
    ? TRANSACTIONS.flatMap((g) => g.items).find((t) => t.id === activeId) ?? null
    : null;

  return (
    <div className="flex h-full w-full overflow-hidden font-manrope bg-[#010810]">

      {/* Feed — mobile uses Vixuz list, desktop placeholder */}
      <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain">
        <VixuzTransactionList
          groups={TRANSACTIONS}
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

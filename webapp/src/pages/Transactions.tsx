import { useState } from 'react';
import { TRANSACTIONS } from '../data/transactions';
import type { TransactionGroup } from '../data/transactions';
import TransactionFeed from '../components/Transactions/TransactionFeed';
import TransactionDetail from '../components/Transactions/TransactionDetail';
import PanelDivider from '../components/PanelDivider';

export default function Transactions() {
  const [selectedId, setSelectedId] = useState<string>('1');
  const [groups, setGroups] = useState<TransactionGroup[]>(TRANSACTIONS);

  const allTransactions = groups.flatMap((g) => g.items);
  const selectedTransaction = allTransactions.find((t) => t.id === selectedId) ?? null;

  function handleCategoryChange(
    id: string,
    category: string,
    categoryEmoji: string,
    categoryClass: string,
  ) {
    setGroups((prev) =>
      prev.map((g) => ({
        ...g,
        items: g.items.map((t) =>
          t.id === id ? { ...t, category, categoryEmoji, categoryClass } : t
        ),
      }))
    );
  }

  return (
    <div className="flex flex-1 overflow-hidden font-manrope bg-[#010810]">
      {/* ── LEFT PANEL: Feed (50%) ── */}
      <div className="w-1/2 flex flex-col overflow-hidden">
        <TransactionFeed
          groups={groups}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onCategoryChange={handleCategoryChange}
        />
      </div>

      <PanelDivider />

      {/* ── RIGHT PANEL: Detail (flex-1) ── */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[#020914]/30">
        <TransactionDetail
          transaction={selectedTransaction}
        />
      </div>
    </div>
  );
}

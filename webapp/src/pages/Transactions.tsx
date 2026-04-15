import { useState } from 'react';
import { TRANSACTIONS } from '../data/transactions';
import type { TransactionGroup } from '../data/transactions';
import TransactionFeed from '../components/TransactionFeed';
import TransactionDetail from '../components/TransactionDetail';
import PanelDivider from '../components/PanelDivider';

export default function Transactions() {
  const [selectedId, setSelectedId] = useState<string>('1');

  // Lift groups into state so category changes propagate to both panels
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
    <div className="flex flex-1 overflow-hidden font-manrope">
      {/* Left panel — 50% */}
      <div className="w-1/2 flex flex-col overflow-hidden">
        <TransactionFeed
          groups={groups}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onCategoryChange={(id, cat, emoji, cls) => handleCategoryChange(id, cat, emoji, cls)}
        />
      </div>

      <PanelDivider />

      {/* Right panel — 50% */}
      <div className="w-1/2 flex flex-col overflow-hidden">
        <TransactionDetail
          transaction={selectedTransaction}
        />
      </div>
    </div>
  );
}

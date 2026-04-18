import { useState, useEffect } from 'react';
import { TRANSACTIONS } from '../data/transactions';
import type { TransactionGroup, Transaction } from '../data/transactions';
import TransactionFeed from '../components/Transactions/TransactionFeed';
import TransactionDetail from '../components/Transactions/TransactionDetail';
import PanelDivider from '../components/PanelDivider';
import TransactionModal from '../components/Transactions/TransactionModal';
import TransactionForm from '../components/Transactions/TransactionForm';
import { useHeaderActions } from '../contexts/HeaderActionsContext';

export default function Transactions() {
  const [activeId, setActiveId] = useState<string>('1');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(['1']));
  const [groups, setGroups] = useState<TransactionGroup[]>(TRANSACTIONS);
  const [activeFilters, setActiveFilters] = useState<Array<{ id: string; label: string; type: string }>>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { setOnAddTransaction, setOnAddFilter, onOpenFilterMenu, setOnSearch } = useHeaderActions();

  // Register header actions
  useEffect(() => {
    setOnAddTransaction(() => setIsModalOpen(true));
    
    setOnAddFilter((filter: any) => {
      setActiveFilters(prev => {
        if (prev.some(f => f.label === filter.label)) return prev;
        return [...prev, filter];
      });
    });

    setOnSearch((q: string) => {
      setSearchQuery(q);
    });

    return () => {
      setOnAddTransaction(undefined);
      setOnAddFilter(undefined);
      setOnSearch(undefined);
    };
  }, [setOnAddTransaction, setOnAddFilter, setOnSearch]);

  // Derived filtered data
  const filteredGroups = groups.map(group => ({
    ...group,
    items: group.items.filter(tx => {
      const matchesSearch = !searchQuery || 
        tx.merchant.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesSearch;
    })
  })).filter(group => group.items.length > 0);

  const allTransactions = filteredGroups.flatMap((g) => g.items);
  const allVisibleIds = allTransactions.map(t => t.id);
  const selectedTransaction = allTransactions.find((t) => t.id === activeId) || (allTransactions.length > 0 ? allTransactions[0] : null);

  const handleRowClick = (id: string) => {
    setActiveId(id);
    setSelectedIds(new Set([id]));
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = (isSelect: boolean) => {
    if (isSelect) {
      setSelectedIds(new Set(allVisibleIds));
    } else {
      setSelectedIds(new Set());
    }
  };

  function handleSaveNewTransaction(data: any) {
    const newTx: Transaction = {
      ...data,
      id: Math.random().toString(36).substr(2, 9),
    };

    setGroups(prev => [
      {
        dateLabel: 'JUST ADDED',
        items: [newTx]
      },
      ...prev
    ]);
    setIsModalOpen(false);
  }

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

  const handleBulkCategoryChange = (
    category: string,
    categoryEmoji: string,
    categoryClass: string,
  ) => {
    setGroups((prev) =>
      prev.map((g) => ({
        ...g,
        items: g.items.map((t) =>
          selectedIds.has(t.id) ? { ...t, category, categoryEmoji, categoryClass } : t
        ),
      }))
    );
  };

  const handleRemoveFilter = (filterId: string) => {
    setActiveFilters(prev => prev.filter(f => f.id !== filterId));
  };

  return (
    <div className="flex flex-1 overflow-hidden font-manrope bg-[#010810]">
      {/* ── LEFT PANEL: Feed (50%) ── */}
      <div className="w-1/2 flex flex-col overflow-hidden border-r border-white/5">
        <TransactionFeed
          groups={filteredGroups}
          activeId={activeId}
          selectedIds={selectedIds}
          onSelect={handleRowClick}
          onToggleSelect={handleToggleSelect}
          onSelectAll={handleSelectAll}
          onBulkCategoryChange={handleBulkCategoryChange}
          activeFilters={activeFilters}
          onRemoveFilter={handleRemoveFilter}
          onAddFilterClick={onOpenFilterMenu}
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

      <TransactionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="New Transaction"
      >
        <TransactionForm
          onSave={handleSaveNewTransaction}
          onCancel={() => setIsModalOpen(false)}
        />
      </TransactionModal>
    </div>
  );
}

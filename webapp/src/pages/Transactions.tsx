import { useState, useEffect, useCallback, useMemo } from 'react';
import TransactionFeed from '../components/Transactions/TransactionFeed';
import TransactionDetail from '../components/Transactions/TransactionDetail';
import PanelDivider from '../components/PanelDivider';
import TransactionModal from '../components/Transactions/TransactionModal';
import TransactionForm from '../components/Transactions/TransactionForm';
import { useHeaderActions } from '../contexts/HeaderActionsContext';
import { useTransactions } from '../contexts/TransactionsContext';
import type { Transaction } from '../data/transactions';

export default function Transactions() {
  const { groups, updateTransaction, bulkUpdateTransactions } = useTransactions();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeFilters, setActiveFilters] = useState<Array<{ id: string; label: string; type: string }>>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { setOnAddTransaction, setOnAddFilter, onOpenFilterMenu, setOnSearch, sortConfig, setSortConfig } = useHeaderActions();

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleRowClick = useCallback((id: string) => {
    setActiveId(id);
    setSelectedIds(new Set([id]));
  }, []);

  const handleSelectAll = useCallback((isSelect: boolean) => {
    if (isSelect) {
      const ids = groups.flatMap(g => g.items.map(i => i.id));
      setSelectedIds(new Set(ids));
    } else {
      setSelectedIds(new Set());
    }
  }, [groups]);

  const handleCategoryChange = useCallback((id: string, category: string, categoryEmoji: string, categoryClass: string) => {
    updateTransaction(id, { category, categoryEmoji, categoryClass });
  }, [updateTransaction]);

  const handleBulkCategoryChange = useCallback((category: string, categoryEmoji: string, categoryClass: string) => {
    bulkUpdateTransactions(Array.from(selectedIds), { category, categoryEmoji, categoryClass });
  }, [bulkUpdateTransactions, selectedIds]);

  const handleTagsChange = useCallback((id: string, tagIds: string[]) => {
    updateTransaction(id, { tagIds });
  }, [updateTransaction]);

  const handleGoalChange = useCallback((id: string, goalId: string | undefined) => {
    updateTransaction(id, { goalId });
  }, [updateTransaction]);

  const handleBulkTagsChange = useCallback((tagIds: string[]) => {
    bulkUpdateTransactions(Array.from(selectedIds), { tagIds });
  }, [bulkUpdateTransactions, selectedIds]);

  const handleBulkTagToggle = useCallback((tagId: string) => {
    const selectedTxs = groups.flatMap(g => g.items).filter(t => selectedIds.has(t.id));
    const allHaveIt = selectedTxs.length > 0 && selectedTxs.every(t => (t.tagIds || []).includes(tagId));
    
    selectedTxs.forEach(t => {
      const current = t.tagIds || [];
      const next = allHaveIt 
        ? current.filter(id => id !== tagId)
        : (current.includes(tagId) ? current : [...current, tagId]);
      updateTransaction(t.id, { tagIds: next });
    });
  }, [groups, selectedIds, updateTransaction]);

  const handleBulkClearTags = useCallback(() => {
    bulkUpdateTransactions(Array.from(selectedIds), { tagIds: [] });
  }, [bulkUpdateTransactions, selectedIds]);

  const handleBulkGoalChange = useCallback((goalId: string | undefined) => {
    bulkUpdateTransactions(Array.from(selectedIds), { goalId });
  }, [bulkUpdateTransactions, selectedIds]);

  const handleRemoveFilter = useCallback((filterId: string) => {
    setActiveFilters(prev => prev.filter(f => f.id !== filterId));
  }, []);

  const handleSaveNewTransaction = useCallback((data: any) => {
    // Note: We'd need an addTransaction in context for this to be perfect
    // For now, let's keep it simple
    setIsModalOpen(false);
  }, []);

  useEffect(() => {
    setOnAddTransaction(() => setIsModalOpen(true));
    setOnAddFilter((filter: any) => {
      setActiveFilters(prev => {
        if (prev.some(f => f.label === filter.label)) return prev;
        return [...prev, filter];
      });
    });
    setOnSearch((q: string) => setSearchQuery(q));
    return () => {
      setOnAddTransaction(undefined);
      setOnAddFilter(undefined);
      setOnSearch(undefined);
    };
  }, [setOnAddTransaction, setOnAddFilter, setOnSearch]);

  const filteredGroups = useMemo(() => {
    // 1. Flatten all items first to apply filters and sorting globally if needed
    let allItems = groups.flatMap(g => g.items.map(i => ({ ...i, dateLabel: g.dateLabel })));

    // 2. Apply Filters
    allItems = allItems.filter(tx => {
      const matchesSearch = !searchQuery || 
        tx.merchant.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.category.toLowerCase().includes(searchQuery.toLowerCase());
      
      if (!matchesSearch) return false;
      if (activeFilters.length === 0) return true;

      // Group active filters by type to apply OR logic within groups and AND across groups
      const filterGroups: { [key: string]: typeof activeFilters } = {};
      activeFilters.forEach(f => {
        if (!filterGroups[f.type]) filterGroups[f.type] = [];
        filterGroups[f.type].push(f);
      });

      // Transaction must match AT LEAST ONE filter in EVERY group
      return Object.entries(filterGroups).every(([type, filters]) => {
        return filters.some(f => {
          if (f.type === 'tag') return tx.tagIds?.includes(f.id);
          if (f.type === 'account') return tx.account === f.id;
          if (f.type === 'category') return tx.category === f.id;
          if (f.type === 'type') {
            if (f.id === 'income') return tx.income;
            if (f.id === 'expense') return !tx.income;
          }
          return true;
        });
      });
    });

    // 3. Apply Sorting
    const parseAmt = (s: string) => parseFloat(s.replace(/[^0-9.]/g, '')) || 0;
    
    allItems.sort((a, b) => {
      if (sortConfig?.key === 'amount') {
        const valA = parseAmt(a.amount);
        const valB = parseAmt(b.amount);
        return sortConfig.direction === 'desc' ? valB - valA : valA - valB;
      }
      
      // Default: Date sorting
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      const dir = sortConfig?.key === 'date' ? sortConfig.direction : 'desc'; // Default to newest if no sort set
      return dir === 'desc' ? dateB - dateA : dateA - dateB;
    });

    // 4. Re-group or Flat-label
    if (sortConfig?.key === 'amount') {
      return [{
        dateLabel: `SORTED BY ${sortConfig.label.toUpperCase()}`,
        items: allItems
      }];
    }

    // Standard date grouping (if not already grouped or if we need to re-group after filtering)
    // For simplicity, if we are date-sorting, we'll re-group by the unique date labels from the original data
    const grouped: { [key: string]: any[] } = {};
    allItems.forEach(item => {
      const label = item.dateLabel || item.date; // Use existing label if possible
      if (!grouped[label]) grouped[label] = [];
      grouped[label].push(item);
    });

    // Sort the groups themselves by date if needed
    return Object.entries(grouped).map(([label, items]) => ({
      dateLabel: label,
      items
    })).sort((a, b) => {
      const dateA = new Date(a.items[0].date).getTime();
      const dateB = new Date(b.items[0].date).getTime();
      const dir = sortConfig?.key === 'date' ? sortConfig.direction : 'desc';
      return dir === 'desc' ? dateB - dateA : dateA - dateB;
    });
  }, [groups, searchQuery, activeFilters, sortConfig]);

  const allTransactions = useMemo(() => filteredGroups.flatMap(g => g.items), [filteredGroups]);
  const selectedTransaction = useMemo(() => activeId ? (allTransactions.find(t => t.id === activeId) || null) : null, [allTransactions, activeId]);

  return (
    <div className="flex flex-1 overflow-hidden font-manrope bg-[#010810]">
      <div className="w-1/2 flex flex-col overflow-hidden border-r border-white/5">
        <TransactionFeed
          groups={filteredGroups}
          activeId={activeId}
          selectedIds={selectedIds}
          onSelect={handleRowClick}
          onToggleSelect={handleToggleSelect}
          onSelectAll={handleSelectAll}
          onBulkCategoryChange={handleBulkCategoryChange}
          onBulkTagToggle={handleBulkTagToggle}
          onBulkClearTags={handleBulkClearTags}
          onBulkGoalChange={handleBulkGoalChange}
          activeFilters={activeFilters}
          onRemoveFilter={handleRemoveFilter}
          onAddFilterClick={onOpenFilterMenu}
          onCategoryChange={handleCategoryChange}
          onTagsChange={handleTagsChange}
          sortConfig={sortConfig}
          onRemoveSort={() => setSortConfig(null)}
        />
      </div>

      <PanelDivider />

      <div className="flex-1 flex flex-col overflow-hidden bg-[#020914]/30">
        <TransactionDetail
          transaction={selectedTransaction}
          onTagsChange={(tagIds) => selectedTransaction && handleTagsChange(selectedTransaction.id, tagIds)}
          onGoalChange={(goalId) => selectedTransaction && handleGoalChange(selectedTransaction.id, goalId)}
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

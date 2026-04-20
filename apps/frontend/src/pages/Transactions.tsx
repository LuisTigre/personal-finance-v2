import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import TransactionFeed from '../components/Transactions/TransactionFeed';
import TransactionDetail from '../components/Transactions/TransactionDetail';
import PanelDivider from '../components/PanelDivider';
import TransactionModal from '../components/Transactions/TransactionModal';
import TransactionForm from '../components/Transactions/TransactionForm';
import { useHeaderActions, useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useTransactions } from '../contexts/TransactionsContext';
import type { Transaction } from '../data/transactions';

export default function Transactions() {
  const { groups, updateTransaction, bulkUpdateTransactions, toggleReview } = useTransactions();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeFilters, setActiveFilters] = useState<Array<{ id: string; label: string; type: string }>>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [ghostIds, setGhostIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{ message: string; action: () => void } | null>(null);
  const toastTimeout = useRef<NodeJS.Timeout | null>(null);

  const { onOpenFilterMenu, sortConfig } = useHeaderActions();
  const { setOnAddTransaction, setOnAddFilter, setOnSearch, setSortConfig } = useHeaderSetters();

  // 1. Move Memos Up (to avoid ReferenceErrors in hooks defined below)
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
          if (f.type === 'review') {
             // If Ghost ID, always match the "To Review" filter even if it's already reviewed
             if (ghostIds.has(tx.id) && f.id === 'to-review') return true;
             if (f.id === 'to-review') return !tx.isReviewed;
             if (f.id === 'reviewed') return tx.isReviewed;
          }
          if (f.type === 'recurring') {
            if (f.id === 'is-recurring') return tx.isRecurring;
            if (f.id === 'not-recurring') return !tx.isRecurring;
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
  }, [groups, searchQuery, activeFilters, sortConfig, ghostIds]);

  const allTransactions = useMemo(() => filteredGroups.flatMap(g => g.items), [filteredGroups]);
  const selectedTransaction = useMemo(() => activeId ? (allTransactions.find(t => t.id === activeId) || null) : null, [allTransactions, activeId]);

  // 2. Callbacks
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

  const handleToggleReview = useCallback((id: string) => {
    const tx = groups.flatMap(g => g.items).find(t => t.id === id);
    if (!tx) return;

    const isNowReviewed = !tx.isReviewed;
    toggleReview(id);

    // If we are filtering by "To Review" (isReviewed === false)
    // and we just reviewed it, add to ghostIds to delay removal
    const isToReviewFilterActive = activeFilters.some(f => f.type === 'review' && f.id === 'to-review');
    
    if (isToReviewFilterActive && isNowReviewed) {
      setGhostIds(prev => new Set(prev).add(id));
      setTimeout(() => {
        setGhostIds(prev => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }, 1500);
    }

    // Show undo toast
    setToast({
      message: isNowReviewed ? 'Marked as reviewed' : 'Marked as unreviewed',
      action: () => toggleReview(id)
    });

    if (toastTimeout.current) clearTimeout(toastTimeout.current);
    toastTimeout.current = setTimeout(() => setToast(null), 5000);
  }, [groups, toggleReview, activeFilters]);

  // effects at lower priority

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

  // Keyboard Navigation & Hotkeys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      const allIds = filteredGroups.flatMap(g => g.items.map(i => i.id));
      const currentIndex = activeId ? allIds.indexOf(activeId) : -1;

      switch (e.key.toLowerCase()) {
        case 'r':
          if (activeId) handleToggleReview(activeId);
          break;
        case 'arrowdown':
          e.preventDefault();
          if (currentIndex < allIds.length - 1) {
            handleRowClick(allIds[currentIndex + 1]);
          }
          break;
        case 'arrowup':
          e.preventDefault();
          if (currentIndex > 0) {
            handleRowClick(allIds[currentIndex - 1]);
          }
          break;
        case '/':
          e.preventDefault();
          const searchInput = document.querySelector('input[placeholder*="Search"]') as HTMLInputElement;
          searchInput?.focus();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeId, filteredGroups, handleToggleReview, handleRowClick]);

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
          onToggleReview={() => selectedTransaction && handleToggleReview(selectedTransaction.id)}
        />
      </div>

      {/* --- Undo Toast --- */}
      {toast && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[1000] flex items-center gap-4 px-6 py-3 bg-[#0a1425] border border-white/10 rounded-2xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] animate-in fade-in slide-in-from-bottom-4 duration-300">
          <span className="text-[13px] font-bold text-white/80">{toast.message}</span>
          <button 
            onClick={() => { toast.action(); setToast(null); }}
            className="text-[11px] font-extrabold text-[#5b96f1] uppercase tracking-[1px] hover:text-white transition-colors"
          >
            Undo
          </button>
          <div className="w-px h-3 bg-white/10" />
          <button 
            onClick={() => setToast(null)}
            className="material-symbols-outlined text-[16px] text-[#486e9e] hover:text-white transition-colors"
          >
            close
          </button>
        </div>
      )}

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

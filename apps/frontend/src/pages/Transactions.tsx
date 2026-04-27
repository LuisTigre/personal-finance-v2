import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import TransactionFeed from '../components/Transactions/TransactionFeed';
import TransactionDetail from '../components/Transactions/TransactionDetail';
import type { TransactionRowItem } from '../components/Transactions/TransactionRow';
import PanelDivider from '../components/PanelDivider';
import TransactionModal from '../components/Transactions/TransactionModal';
import TransactionForm from '../components/Transactions/TransactionForm';
import TransactionSplitForm from '../components/Transactions/TransactionSplitForm';
import ReceiptScanForm from '../components/Transactions/ReceiptScanForm';
import { useHeaderActions, useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useTransactions } from '../contexts/TransactionsContext';
import type { Transaction, TransactionGroup } from '../data/transactions';
import { getNumericAmount } from '../lib/transactions';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { createTransaction, getTransactionDetails, type CreateTransactionPayload } from '../api/transactionService';

export default function Transactions() {
  const { currentEnvironmentId } = useEnvironment();
  const { groups, loading, error, reloadTransactions, updateTransaction, bulkUpdateTransactions, toggleReview } = useTransactions();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<{ parentId: string; item: TransactionRowItem } | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeFilters, setActiveFilters] = useState<Array<{ id: string; label: string; type: string }>>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [splitMode, setSplitMode] = useState<'even' | 'custom'>('custom');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'transaction' | 'item'>('transaction');
  const [itemModeGroups, setItemModeGroups] = useState<TransactionGroup[]>([]);
  const [itemModeLoading, setItemModeLoading] = useState(false);
  const [itemModeError, setItemModeError] = useState<string | null>(null);
  const [ghostIds, setGhostIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{ message: string; action: () => void } | null>(null);
  const toastTimeout = useRef<NodeJS.Timeout | null>(null);

  const { onOpenFilterMenu, sortConfig } = useHeaderActions();
  const { setOnAddTransaction, setOnAddFilter, setOnSearch, setOnSplitTransaction, setOnScanReceipt, setSortConfig } = useHeaderSetters();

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
    allItems.sort((a, b) => {
      if (sortConfig?.key === 'amount') {
        const valA = getNumericAmount(a);
        const valB = getNumericAmount(b);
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
  // Unfiltered universe — used to resolve the parent of a selected item even
  // if filters would hide it from the feed.
  const allUnfilteredTransactions = useMemo(() => groups.flatMap(g => g.items), [groups]);
  const baseSelectedTransaction = useMemo(() => activeId ? (allUnfilteredTransactions.find(t => t.id === activeId) || null) : null, [allUnfilteredTransactions, activeId]);

  // When a child item is selected, synthesize a virtual Transaction so the
  // detail panel can deep-dive on the line item while preserving the parent's
  // account/date context.
  const selectedTransaction: Transaction | null = useMemo(() => {
    if (!selectedItem) return baseSelectedTransaction;
    const parent = allUnfilteredTransactions.find(t => t.id === selectedItem.parentId);
    if (!parent) return baseSelectedTransaction;
    const item = selectedItem.item;
    const currency = parent.currency || 'USD';
    const amountFormatted = new Intl.NumberFormat('en-US', {
      style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
    }).format(Math.abs(item.amount));
    return {
      ...parent,
      id: `${parent.id}::${item.id}`,
      merchant: item.name || parent.merchant,
      category: item.categoryLabel,
      categoryEmoji: item.categoryEmoji,
      categoryClass: item.categoryClass,
      categoryId: item.categoryId || undefined,
      amount: amountFormatted,
      amountValue: Math.abs(item.amount),
      description: item.note || parent.description,
      isItemized: false,
      itemCount: 0,
      isReviewed: true,
    };
  }, [selectedItem, baseSelectedTransaction, allUnfilteredTransactions]);

  // Breadcrumb context shown in the detail panel when viewing a line item.
  const itemContext = useMemo(() => {
    if (!selectedItem) return null;
    const parent = allUnfilteredTransactions.find(t => t.id === selectedItem.parentId);
    if (!parent) return null;
    return {
      parentMerchant: parent.merchant,
      parentAmount: parent.amount,
      parentDateLabel: parent.date || '',
      itemCount: parent.itemCount || 0,
    };
  }, [selectedItem, allUnfilteredTransactions]);

  // Build Item View data: each row is one item occurrence, grouped by item name
  // with quick frequency/avg/total stats in the account subtitle.
  useEffect(() => {
    let cancelled = false;

    const buildItemView = async () => {
      if (viewMode !== 'item') return;
      if (!currentEnvironmentId) {
        setItemModeGroups([]);
        setItemModeError('No active environment selected.');
        return;
      }

      setItemModeLoading(true);
      setItemModeError(null);

      try {
        const sourceTxs = filteredGroups.flatMap((g) => g.items);
        const detailsList = await Promise.all(
          sourceTxs.map(async (tx) => {
            if (tx.isItemized && (tx.itemCount ?? 0) > 0) {
              const details = await getTransactionDetails(currentEnvironmentId, tx.id);
              return { tx, items: details.items || [] };
            }
            return {
              tx,
              items: [
                {
                  id: tx.id,
                  name: tx.merchant,
                  categoryId: tx.categoryId || null,
                  categoryName: tx.category || null,
                  amount: tx.amountValue ?? getNumericAmount(tx),
                  note: tx.description || null,
                },
              ],
            };
          }),
        );

        const grouped = new Map<string, Transaction[]>();
        detailsList.forEach(({ tx, items }) => {
          items.forEach((item, idx) => {
            const itemName = (item.name || 'Unnamed item').trim();
            const groupKey = itemName.toLowerCase();
            const amountValue = Math.abs(Number(item.amount || 0));
            const currency = tx.currency || 'USD';
            const amount = new Intl.NumberFormat('en-US', {
              style: 'currency',
              currency,
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }).format(amountValue);
            const syntheticId = `${tx.id}::${item.id || idx}`;

            const rows = grouped.get(groupKey) ?? [];
            rows.push({
              ...tx,
              id: syntheticId,
              merchant: itemName,
              amount,
              amountValue,
              category: (item.categoryName || tx.category || '').toUpperCase(),
              categoryId: item.categoryId || tx.categoryId,
              description: item.note || tx.description,
              isItemized: false,
              itemCount: 0,
              isReviewed: true,
            });
            grouped.set(groupKey, rows);
          });
        });

        const groupsBuilt: TransactionGroup[] = Array.from(grouped.entries())
          .map(([_, rows]) => {
            const sorted = [...rows].sort((a, b) =>
              new Date(b.transactionDate || b.date).getTime() -
              new Date(a.transactionDate || a.date).getTime(),
            );
            const count = sorted.length;
            const total = sorted.reduce((acc, row) => acc + (row.amountValue ?? 0), 0);
            const avg = count > 0 ? total / count : 0;
            const currency = sorted[0]?.currency || 'USD';
            const avgText = new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(avg);

            sorted.forEach((row) => {
              row.account = `${count}x • avg ${avgText}`;
            });

            return {
              dateLabel: sorted[0]?.merchant || 'Item',
              items: sorted,
            };
          })
          .sort((a, b) => {
            const aCount = a.items.length;
            const bCount = b.items.length;
            if (bCount !== aCount) return bCount - aCount;
            return a.dateLabel.localeCompare(b.dateLabel);
          });

        if (!cancelled) {
          setItemModeGroups(groupsBuilt);
        }
      } catch (buildError) {
        if (!cancelled) {
          console.error('Failed to build item view:', buildError);
          setItemModeGroups([]);
          setItemModeError('Unable to load item view right now.');
        }
      } finally {
        if (!cancelled) {
          setItemModeLoading(false);
        }
      }
    };

    void buildItemView();
    return () => {
      cancelled = true;
    };
  }, [viewMode, currentEnvironmentId, filteredGroups]);

  const itemSelectionMap = useMemo(() => {
    const map = new Map<string, { parentId: string; item: TransactionRowItem }>();
    itemModeGroups.forEach((group) => {
      group.items.forEach((tx) => {
        const [parentId, itemId = ''] = tx.id.split('::');
        const amount = tx.amountValue ?? getNumericAmount(tx);
        map.set(tx.id, {
          parentId,
          item: {
            id: itemId,
            name: tx.merchant,
            categoryId: tx.categoryId || '',
            categoryLabel: tx.category || '',
            categoryEmoji: tx.categoryEmoji || '',
            categoryClass: tx.categoryClass || 'bg-white/[0.05] text-white/80',
            amount,
            note: tx.description || '',
          },
        });
      });
    });
    return map;
  }, [itemModeGroups]);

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
    if (id.includes('::')) {
      const selected = itemSelectionMap.get(id);
      if (selected) {
        setActiveId(selected.parentId);
        setSelectedItem(selected);
        setSelectedIds(new Set([selected.parentId]));
        return;
      }
    }
    setActiveId(id);
    setSelectedItem(null);
    setSelectedIds(new Set([id]));
  }, [itemSelectionMap]);

  const handleItemSelect = useCallback((parentTx: Transaction, item: TransactionRowItem) => {
    setActiveId(parentTx.id);
    setSelectedItem({ parentId: parentTx.id, item });
  }, []);

  const handleSelectAll = useCallback((isSelect: boolean) => {
    if (isSelect) {
      const ids = filteredGroups.flatMap(g => g.items.map(i => i.id));
      setSelectedIds(new Set(ids));
    } else {
      setSelectedIds(new Set());
    }
  }, [filteredGroups]);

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

  const handleSaveNewTransaction = useCallback(async (data: CreateTransactionPayload) => {
    if (!currentEnvironmentId) {
      throw new Error('No active environment selected');
    }

    await createTransaction(currentEnvironmentId, data);
    await reloadTransactions();
    setIsModalOpen(false);
  }, [currentEnvironmentId, reloadTransactions]);

  const handleOpenSplit = useCallback((mode: 'even' | 'custom') => {
    const target = selectedTransaction || allTransactions[0] || null;
    if (!target) {
      return;
    }

    if (!selectedTransaction) {
      setActiveId(target.id);
      setSelectedIds(new Set([target.id]));
    }

    setSplitMode(mode);
    setIsSplitModalOpen(true);
  }, [selectedTransaction, allTransactions]);

  useEffect(() => {
    setOnAddTransaction(() => setIsModalOpen(true));
    setOnAddFilter((filter: any) => {
      setActiveFilters(prev => {
        if (prev.some(f => f.label === filter.label)) return prev;
        return [...prev, filter];
      });
    });
    setOnSearch((q: string) => setSearchQuery(q));
    setOnSplitTransaction((mode) => handleOpenSplit(mode));
    setOnScanReceipt(() => setIsReceiptModalOpen(true));
    return () => {
      setOnAddTransaction(undefined);
      setOnAddFilter(undefined);
      setOnSearch(undefined);
      setOnSplitTransaction(undefined);
      setOnScanReceipt(undefined);
    };
  }, [setOnAddTransaction, setOnAddFilter, setOnSearch, setOnSplitTransaction, setOnScanReceipt, handleOpenSplit]);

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
          groups={viewMode === 'item' ? itemModeGroups : filteredGroups}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          loading={viewMode === 'item' ? itemModeLoading : loading}
          error={viewMode === 'item' ? itemModeError : error}
          activeId={activeId}
          selectedIds={viewMode === 'item' ? new Set<string>() : selectedIds}
          onSelect={handleRowClick}
          onToggleSelect={viewMode === 'item' ? () => {} : handleToggleSelect}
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
          onItemSelect={handleItemSelect}
          activeItemId={selectedItem?.item.id ?? null}
          sortConfig={sortConfig}
          onRemoveSort={() => setSortConfig(null)}
        />
      </div>

      <PanelDivider />

      <div className="flex-1 flex flex-col overflow-hidden bg-[#020914]/30">
        <TransactionDetail
          transaction={selectedTransaction}
          itemContext={itemContext}
          onTagsChange={(tagIds) => selectedTransaction && handleTagsChange(selectedTransaction.id.split('::')[0], tagIds)}
          onGoalChange={(goalId) => selectedTransaction && handleGoalChange(selectedTransaction.id.split('::')[0], goalId)}
          onToggleReview={() => selectedTransaction && handleToggleReview(selectedTransaction.id.split('::')[0])}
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

      {currentEnvironmentId && selectedTransaction && (
        <TransactionModal
          isOpen={isSplitModalOpen}
          onClose={() => setIsSplitModalOpen(false)}
          title={splitMode === 'even' ? 'Split Evenly' : 'Custom Split'}
        >
          <TransactionSplitForm
            environmentId={currentEnvironmentId}
            transaction={selectedTransaction}
            mode={splitMode}
            onSaved={async () => {
              await reloadTransactions();
              setIsSplitModalOpen(false);
            }}
            onCancel={() => setIsSplitModalOpen(false)}
          />
        </TransactionModal>
      )}

      {currentEnvironmentId && (
        <TransactionModal
          isOpen={isReceiptModalOpen}
          onClose={() => setIsReceiptModalOpen(false)}
          title="Scan Receipt"
          size="wide"
        >
          <ReceiptScanForm
            environmentId={currentEnvironmentId}
            onSaved={async () => {
              await reloadTransactions();
              setIsReceiptModalOpen(false);
            }}
            onCancel={() => setIsReceiptModalOpen(false)}
          />
        </TransactionModal>
      )}
    </div>
  );
}

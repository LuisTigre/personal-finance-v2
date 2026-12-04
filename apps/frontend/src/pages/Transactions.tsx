import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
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
import { loadItemViewGroups, resolveReceiptLineName } from '../lib/itemView';
import { getNumericAmount, resolveCategoryEmoji, resolveCategoryClass } from '../lib/transactions';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { createTransaction, getTransactionDetails, replaceTransactionItems, replaceTransactionTags, updateTransactionCategory, type CreateTransactionPayload } from '../api/transactionService';
import { consumePendingRetryReceipt, clearPendingRetryReceipt } from '../lib/pendingRetryReceipt';
import { enqueuePendingTransaction } from '../lib/pendingTransactionRegistry';
import { syncTransactions } from '../lib/syncTransactions';
import { useBackgroundReceiptScan } from '../contexts/BackgroundReceiptScanContext';
import { useRecurringEvents } from '../contexts/RecurringEventsContext';
import { useRules } from '../contexts/RulesContext';
import { formatMoney } from '../lib/currency';

type ToastState = {
  message: string;
  action: () => void;
  actionLabel?: string;
};

export default function Transactions() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const baseCurrency = currentEnvironment?.baseCurrency || 'PLN';
  const { groups, loading, error, reloadTransactions, updateTransaction, bulkUpdateTransactions, toggleReview, removeTransaction } = useTransactions();
  const { rules, addRule, removeRule } = useRules();
  const { events, addEvent, removeEvent, unmarkOccurrence } = useRecurringEvents();
  const allUnfilteredTransactions = useMemo(() => groups.flatMap(g => g.items), [groups]);
  const { id } = useParams();
  const [activeIdState, setActiveIdState] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const selectedIdsRef = useRef<Set<string>>(new Set());

  // Derive activeId from URL if present, otherwise fallback to local state
  const activeId = useMemo(() => {
    if (id) return id.includes('::') ? id.split('::')[0] : id;
    return activeIdState;
  }, [id, activeIdState]);

  const setActiveId = useCallback((newId: string | null) => {
    if (newId) {
      setActiveIdState(newId);
      navigate(`/transactions/${newId}`);
    } else {
      setActiveIdState(null);
      if (id) navigate('/transactions');
    }
  }, [navigate, id]);

  const [activeFilters, setActiveFilters] = useState<Array<{ id: string; label: string; type: string }>>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMobileAddMenuOpen, setIsMobileAddMenuOpen] = useState(false);
  const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [receiptEditTransactionId, setReceiptEditTransactionId] = useState<string | null>(null);
  const [pendingRetryFile, setPendingRetryFile] = useState<File | null>(null);
  const [splitMode, setSplitMode] = useState<'even' | 'custom'>('custom');
  const [searchQuery, setSearchQuery] = useState('');
  const [listRefreshKey, setListRefreshKey] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [viewMode, setViewMode] = useState<'transaction' | 'item'>(() => {
    if (typeof window === 'undefined') return 'transaction';
    const stored = window.localStorage.getItem('transactions:viewMode');
    return stored === 'item' || stored === 'transaction' ? stored : 'transaction';
  });
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem('transactions:viewMode', viewMode);
  }, [viewMode]);
  const [itemModeGroups, _setItemModeGroups] = useState<TransactionGroup[]>([]);
  const itemModeGroupsRef = useRef<TransactionGroup[]>([]);
  const setItemModeGroups = useCallback((next: TransactionGroup[] | ((prev: TransactionGroup[]) => TransactionGroup[])) => {
    _setItemModeGroups(prev => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      itemModeGroupsRef.current = resolved;
      return resolved;
    });
  }, []);
  const [itemModeLoading, setItemModeLoading] = useState(false);
  const [itemModeError, setItemModeError] = useState<string | null>(null);
  const [itemApiGroups, setItemApiGroups] = useState<TransactionGroup[]>([]);
  const itemLoadRequestRef = useRef(0);
  const [itemChildrenByParent, setItemChildrenByParent] = useState<Record<string, TransactionRowItem[]>>({});
  const [itemChildrenLoading, setItemChildrenLoading] = useState(false);
  const [ghostIds, setGhostIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<ToastState | null>(null);
  const [bulkCategorySaving, setBulkCategorySaving] = useState(false);
  const { state: backgroundReceiptScan, start: startBackgroundReceiptScan, reset: resetBackgroundReceiptScan, notifyMinimized: notifyBackgroundMinimized } = useBackgroundReceiptScan();
  const toastTimeout = useRef<NodeJS.Timeout | null>(null);

  // If we navigated here from the Automation > Receipts retry button, the
  // pending file holder will have a File for us. Open the upload modal with
  // it pre-selected so the user can re-scan / re-upload.
  useEffect(() => {
    const file = consumePendingRetryReceipt();
    if (file) {
      setPendingRetryFile(file);
      setReceiptEditTransactionId(null);
      setIsReceiptModalOpen(true);
    }
  }, []);

  const pushToast = useCallback((nextToast: ToastState) => {
    setToast(nextToast);
    if (toastTimeout.current) clearTimeout(toastTimeout.current);
    toastTimeout.current = setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => {
    selectedIdsRef.current = selectedIds;
  }, [selectedIds]);

  const { onOpenFilterMenu, sortConfig } = useHeaderActions();
  const {
    setOnAddTransaction,
    setOnAddFilter,
    setOnSearch,
    setOnSplitTransaction,
    setOnScanReceipt,
    setOnDeleteTransaction,
    setOnTransactionsViewModeChange,
    setTransactionsViewMode,
    setSortConfig,
  } = useHeaderSetters();

  // Apply preset filter state when coming from Dashboard "Transactions to review".
  useEffect(() => {
    const preset = (location.state as { preset?: string } | null)?.preset;
    if (preset !== 'review-item-view') {
      return;
    }

    setViewMode('item');
    setSearchQuery('');
    setSortConfig(null);
    setActiveFilters([{ id: 'to-review', label: 'To review', type: 'review' }]);

    // Consume navigation state so it doesn't reapply on subsequent renders.
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate, setSortConfig]);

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
          if (f.type === 'tag') {
            if (tx.tagIds?.includes(f.id)) return true;
            const parentPrefix = `${tx.id}::`;
            const hasTaggedItem = itemModeGroupsRef.current.some((group) =>
              group.items.some((item) => item.id.startsWith(parentPrefix) && (item.tagIds || []).includes(f.id)),
            );
            return hasTaggedItem;
          }
          if (f.type === 'account') return tx.account === f.id;
          if (f.type === 'category') return tx.category === f.id;
          if (f.type === 'type') {
            if (f.id === 'income') return tx.income;
            if (f.id === 'expense') return tx.type === 'EXPENSE';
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, searchQuery, activeFilters, sortConfig, ghostIds]);

  const allTransactions = useMemo(() => filteredGroups.flatMap(g => g.items), [filteredGroups]);
  // Unfiltered universe — used to resolve the parent of a selected item even
  // if filters would hide it from the feed.

  // When a child item is selected, synthesize a virtual Transaction so the
  // detail panel can deep-dive on the line item while preserving the parent's
  // account/date context.

  const cleanMerchant = useCallback((merchant: string) => merchant.replace(/\s\d+.*$/, '').replace(/#\d+.*$/, '').trim(), []);

  const computeNextRecurringDate = useCallback((fromDateStr: string): string => {
    const parsed = new Date(fromDateStr);
    const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    date.setMonth(date.getMonth() + 1);
    return date.toISOString().split('T')[0];
  }, []);

  const hasRecurringSetup = useCallback((merchant: string) => {
    const key = cleanMerchant(merchant);
    if (!key) return false;
    return rules.some((rule) => rule.pattern === key)
      || events.some((event) => event.source === 'rule' && cleanMerchant(event.name) === key);
  }, [cleanMerchant, rules, events]);

  const applyRecurringSetup = useCallback((transactions: Transaction[]) => {
    const merchantKeys = new Set<string>();

    transactions.forEach((tx) => {
      if (tx.recurringOccurrenceId) return;
      const merchantKey = cleanMerchant(tx.merchant);
      if (!merchantKey || merchantKeys.has(merchantKey)) return;
      merchantKeys.add(merchantKey);

      const amount = tx.amountValue ?? getNumericAmount(tx);
      const existsRule = rules.some((rule) => rule.pattern === merchantKey);
      if (!existsRule) {
        addRule({
          pattern: merchantKey,
          isRegex: false,
          frequency: 'monthly',
          autoReviewType: 'never',
          amountRange: { min: amount * 0.9, max: amount * 1.1 },
          updates: {
            category: tx.category,
            categoryEmoji: tx.categoryEmoji,
            categoryClass: tx.categoryClass,
            isRecurring: true,
          },
        });
      }

      const existsEvent = events.some((event) => event.source === 'rule' && cleanMerchant(event.name) === merchantKey);
      if (!existsEvent) {
        addEvent({
          name: merchantKey,
          icon: tx.categoryEmoji || '🔄',
          categoryId: tx.categoryId,
          category: tx.category || 'Uncategorized',
          categoryEmoji: tx.categoryEmoji || '',
          categoryClass: tx.categoryClass || '',
          amount,
          frequency: 'monthly',
          nextDate: computeNextRecurringDate(tx.transactionDate || tx.date),
          source: 'rule',
          isActive: true,
        });
      }
    });

    const uniqueIds = Array.from(new Set(transactions.map((tx) => tx.id.split('::')[0])));
    uniqueIds.forEach((id) => updateTransaction(id, { isRecurring: true }));
  }, [cleanMerchant, rules, addRule, events, addEvent, computeNextRecurringDate, updateTransaction]);

  const removeRecurringSetup = useCallback((transactions: Transaction[]) => {
    const merchantKeys = Array.from(new Set(transactions
      .filter((tx) => !tx.recurringOccurrenceId)
      .map((tx) => cleanMerchant(tx.merchant))
      .filter((key) => !!key)));

    merchantKeys.forEach((merchantKey) => {
      rules
        .filter((rule) => rule.pattern === merchantKey)
        .forEach((rule) => removeRule(rule.id));

      events
        .filter((event) => event.source === 'rule' && cleanMerchant(event.name) === merchantKey)
        .forEach((event) => removeEvent(event.id));
    });

    const uniqueIds = Array.from(new Set(transactions.map((tx) => tx.id.split('::')[0])));
    uniqueIds.forEach((id) => updateTransaction(id, { isRecurring: false }));
  }, [cleanMerchant, rules, removeRule, events, removeEvent, updateTransaction]);

  // Breadcrumb context shown in the detail panel when viewing a line item.

  const selectedBaseTransactions = useMemo(() => {
    const selected = Array.from(selectedIds);
    const resolved = selected
      .map((id) => {
        const parentId = id.split('::')[0];
        return allUnfilteredTransactions.find((tx) => tx.id === parentId) || null;
      })
      .filter((tx): tx is Transaction => !!tx)
      .filter((tx) => !tx.recurringOccurrenceId);

    const uniqueById = new Map<string, Transaction>();
    resolved.forEach((tx) => {
      uniqueById.set(tx.id, tx);
    });
    return Array.from(uniqueById.values());
  }, [selectedIds, allUnfilteredTransactions]);

  const bulkRecurringMode: 'set' | 'unset' = useMemo(() => {
    if (selectedBaseTransactions.length === 0) return 'set';
    return selectedBaseTransactions.every((tx) => hasRecurringSetup(tx.merchant)) ? 'unset' : 'set';
  }, [selectedBaseTransactions, hasRecurringSetup]);

  // Preload child rows for itemized parent transactions so both Transaction and Item views
  // are driven from transaction-backed data, not a separate transaction_item frontend flow.
  useEffect(() => {
    let cancelled = false;

    const loadItemChildren = async () => {
      if (!currentEnvironmentId) {
        setItemChildrenByParent({});
        setItemChildrenLoading(false);
        return;
      }

      const sourceTxs = groups.flatMap((g) => g.items);
      const itemizedParents = sourceTxs.filter((tx) => tx.isItemized && (tx.itemCount ?? 0) > 0);

      if (itemizedParents.length === 0) {
        setItemChildrenByParent({});
        setItemChildrenLoading(false);
        return;
      }

      setItemChildrenLoading(true);
      try {
        const loaded = await Promise.all(
          itemizedParents.map(async (tx) => {
            const details = await getTransactionDetails(currentEnvironmentId, tx.id);
            const rows: TransactionRowItem[] = await Promise.all((details.items || []).map(async (item, idx) => {
              const itemCategory = (item.categoryName || '').toUpperCase();
              return {
                id: item.id || `${idx}`,
                name: await resolveReceiptLineName(currentEnvironmentId, item),
                categoryId: item.categoryId || '',
                categoryLabel: itemCategory,
                categoryEmoji: item.categoryEmoji || resolveCategoryEmoji(itemCategory),
                categoryClass: resolveCategoryClass(itemCategory),
                amount: Number(item.amount || 0),
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                note: item.note || '',
                tagIds: item.tagIds ?? [],
              };
            }));
            return { parentId: tx.id, rows };
          }),
        );

        if (cancelled) {
          return;
        }

        const nextMap: Record<string, TransactionRowItem[]> = {};
        loaded.forEach(({ parentId, rows }) => {
          nextMap[parentId] = rows;
        });
        setItemChildrenByParent(nextMap);
      } catch (loadError) {
        if (!cancelled) {
          console.error('Failed to preload item-view children:', loadError);
          setItemChildrenByParent({});
        }
      } finally {
        if (!cancelled) {
          setItemChildrenLoading(false);
        }
      }
    };

    void loadItemChildren();
    return () => {
      cancelled = true;
    };
  }, [currentEnvironmentId, groups]);

  // Item view comes from the backend line-item list. Rebuilding it from parent
  // receipts falls back to the receipt row when child details are missing.
  useEffect(() => {
    const requestId = ++itemLoadRequestRef.current;

    if (viewMode !== 'item') return;
    if (!currentEnvironmentId) {
      setItemApiGroups([]);
      setItemModeError('No active environment selected.');
      setItemModeLoading(false);
      return;
    }

    setItemModeLoading(true);
    setItemModeError(null);

    loadItemViewGroups(currentEnvironmentId, baseCurrency)
      .then((groups) => {
        if (requestId !== itemLoadRequestRef.current) return;
        setItemApiGroups(groups);
      })
      .catch((loadError) => {
        if (requestId !== itemLoadRequestRef.current) return;
        console.error('Failed to load item view:', loadError);
        setItemApiGroups([]);
        setItemModeError('Unable to load line items.');
      })
      .finally(() => {
        if (requestId !== itemLoadRequestRef.current) return;
        setItemModeLoading(false);
      });
  }, [viewMode, currentEnvironmentId, baseCurrency, listRefreshKey]);

  // Build Item View data from the line-item list.
  useEffect(() => {
    if (viewMode !== 'item') return;
    if (!currentEnvironmentId) {
      setItemModeGroups([]);
      return;
    }

    const sourceTxs = itemApiGroups.flatMap((g) => g.items);
    const itemRows: Array<Transaction & { dateLabel: string }> = [];

    sourceTxs.forEach((tx) => {
      const dateLabel = (tx as Transaction & { dateLabel?: string }).dateLabel
        || itemApiGroups.find(g => g.items.some(i => i.id === tx.id))?.dateLabel
        || tx.date
        || 'Other';

      itemRows.push({
        ...tx,
        itemStoreName: tx.itemStoreName || tx.merchant,
        isItemized: false,
        itemCount: 0,
        dateLabel,
      });
    });

    const filteredItems = itemRows.filter((tx) => {
      const matchesSearch = !searchQuery
        || tx.merchant.toLowerCase().includes(searchQuery.toLowerCase())
        || tx.category.toLowerCase().includes(searchQuery.toLowerCase())
        || (tx.description || '').toLowerCase().includes(searchQuery.toLowerCase())
        || (tx.itemStoreName || '').toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;
      if (activeFilters.length === 0) return true;

      const filterGroups: { [key: string]: typeof activeFilters } = {};
      activeFilters.forEach((f) => {
        if (!filterGroups[f.type]) filterGroups[f.type] = [];
        filterGroups[f.type].push(f);
      });

      return Object.entries(filterGroups).every(([_, filters]) => {
        return filters.some((f) => {
          if (f.type === 'tag') return tx.tagIds?.includes(f.id);
          if (f.type === 'account') return tx.account === f.id;
          if (f.type === 'category') return tx.category === f.id;
          if (f.type === 'type') {
            if (f.id === 'income') return tx.income;
            if (f.id === 'expense') return tx.type === 'EXPENSE';
          }
          if (f.type === 'review') {
            const reviewId = tx.id.includes('::') ? tx.id.split('::')[0] : tx.id;
            if (ghostIds.has(reviewId) && f.id === 'to-review') return true;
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

    filteredItems.sort((a, b) => {
      if (sortConfig?.key === 'amount') {
        const valA = getNumericAmount(a);
        const valB = getNumericAmount(b);
        return sortConfig.direction === 'desc' ? valB - valA : valA - valB;
      }

      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      const dir = sortConfig?.key === 'date' ? sortConfig.direction : 'desc';
      return dir === 'desc' ? dateB - dateA : dateA - dateB;
    });

    let groupsBuilt: TransactionGroup[];
    if (sortConfig?.key === 'amount') {
      groupsBuilt = [{
        dateLabel: `SORTED BY ${sortConfig.label.toUpperCase()}`,
        items: filteredItems,
      }];
    } else {
      const groupedByDate = new Map<string, Transaction[]>();
      const dateOrder: string[] = [];
      filteredItems.forEach((item) => {
        const label = (item as Transaction & { dateLabel?: string }).dateLabel || item.date;
        if (!groupedByDate.has(label)) {
          dateOrder.push(label);
          groupedByDate.set(label, []);
        }
        groupedByDate.get(label)!.push(item);
      });

      groupsBuilt = dateOrder
        .filter((label) => (groupedByDate.get(label)?.length ?? 0) > 0)
        .map((label) => ({ dateLabel: label, items: groupedByDate.get(label)! }));
    }

    setItemModeGroups(groupsBuilt);
  }, [
    viewMode,
    currentEnvironmentId,
    itemApiGroups,
    activeFilters,
    searchQuery,
    sortConfig,
    ghostIds,
  ]);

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
            name: tx.description || tx.merchant,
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

  const [selectedItem, setSelectedItemState] = useState<{ parentId: string; item: TransactionRowItem } | null>(null);

  // Sync selectedItem from URL or activeId
  useEffect(() => {
    const targetId = id || activeIdState;
    if (!targetId || !targetId.includes('::')) {
      setSelectedItemState(null);
      return;
    }
    const [parentId, childId] = targetId.split('::');
    const childRows = itemChildrenByParent[parentId];
    if (childRows) {
      const item = childRows.find(r => r.id === childId);
      if (item) setSelectedItemState({ parentId, item });
    } else if (itemSelectionMap.has(targetId)) {
      setSelectedItemState(itemSelectionMap.get(targetId)!);
    }
  }, [id, activeIdState, itemChildrenByParent, itemSelectionMap]);

  const setSelectedItem = useCallback((val: { parentId: string; item: TransactionRowItem } | null) => {
    if (val) {
      navigate(`/transactions/${val.parentId}::${val.item.id}`);
    } else {
      setSelectedItemState(null);
      if (id) navigate('/transactions');
    }
  }, [navigate, id]);


  const baseSelectedTransaction = useMemo(() => activeId ? (allUnfilteredTransactions.find(t => t.id === activeId) || null) : null, [allUnfilteredTransactions, activeId]);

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

  const selectedTransaction: Transaction | null = useMemo(() => {
    if (!selectedItem) return baseSelectedTransaction;
    const parent = allUnfilteredTransactions.find(t => t.id === selectedItem.parentId);
    if (!parent) return baseSelectedTransaction;
    const item = selectedItem.item;
    const currency = parent.currency || baseCurrency;
    const amountFormatted = formatMoney(Math.abs(item.amount), currency, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return {
      ...parent,
      id: `${parent.id}::${item.id}`,
      merchant: parent.merchant,
      category: item.categoryLabel,
      categoryEmoji: item.categoryEmoji,
      categoryClass: item.categoryClass,
      categoryId: item.categoryId || undefined,
      amount: amountFormatted,
      amountValue: Math.abs(item.amount),
      description: item.name || parent.description,
      isItemized: false,
      itemCount: 0,
      isReviewed: true,
    };
  }, [selectedItem, baseSelectedTransaction, allUnfilteredTransactions]);

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      selectedIdsRef.current = next;
      return next;
    });
  }, []);

  const handleRowClick = useCallback((id: string) => {
    // A second click on the only selected row clears it and hides the action bar.
    setSelectedIds((prev) => {
      if (prev.size === 1 && prev.has(id)) {
        const next = new Set<string>();
        selectedIdsRef.current = next;
        return next;
      }
      const next = new Set([id]);
      selectedIdsRef.current = next;
      return next;
    });
  }, []);

  const handleRowOpen = useCallback((id: string) => {
    // Double click opens the details panel.
    if (id.includes('::')) {
      const selected = itemSelectionMap.get(id);
      if (selected) {
        setActiveId(selected.parentId);
        setSelectedItem(selected);
        const next = new Set([id]);
        selectedIdsRef.current = next;
        setSelectedIds(next);
        return;
      }
    }
    setActiveId(id);
    // Clear a line-item selection without setSelectedItem(null), which
    // navigates back to /transactions and drops the id just opened.
    setSelectedItemState(null);
    const next = new Set([id]);
    selectedIdsRef.current = next;
    setSelectedIds(next);
  }, [itemSelectionMap]);

  const handleItemSelect = useCallback((parentTx: Transaction, item: TransactionRowItem) => {
    setActiveId(parentTx.id);
    setSelectedItem({ parentId: parentTx.id, item });
  }, []);

  const handleIdentityChange = useCallback((id: string, patch: { description?: string; amountValue?: number }) => {
    const money = (value: number, currency?: string) => formatMoney(value, currency || baseCurrency, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

    if (id.includes('::')) {
      const [parentId, childId] = id.split('::');
      const applyRow = (item: Transaction): Transaction => {
        if (item.id !== id) return item;
        return {
          ...item,
          ...(patch.description != null ? { description: patch.description } : {}),
          ...(patch.amountValue != null ? { amountValue: patch.amountValue, amount: money(patch.amountValue, item.currency) } : {}),
        };
      };
      setItemModeGroups((prev) => prev.map((group) => ({ ...group, items: group.items.map(applyRow) })));
      setItemApiGroups((prev) => prev.map((group) => ({ ...group, items: group.items.map(applyRow) })));
      setItemChildrenByParent((prev) => {
        const rows = prev[parentId];
        if (!rows) return prev;
        return {
          ...prev,
          [parentId]: rows.map((row) => row.id === childId
            ? { ...row, name: patch.description ?? row.name, amount: patch.amountValue ?? row.amount }
            : row),
        };
      });
      if (patch.amountValue != null) {
        const rows = itemChildrenByParent[parentId] || [];
        const total = rows.reduce((sum, row) => sum + Math.abs(row.id === childId ? patch.amountValue! : row.amount), 0);
        const parent = allUnfilteredTransactions.find((item) => item.id === parentId);
        updateTransaction(parentId, { amountValue: total, amount: money(total, parent?.currency) });
      }
      return;
    }

    updateTransaction(id, {
      ...(patch.description != null ? { description: patch.description } : {}),
      ...(patch.amountValue != null ? { amountValue: patch.amountValue, amount: money(patch.amountValue) } : {}),
    });
  }, [allUnfilteredTransactions, baseCurrency, itemChildrenByParent, updateTransaction]);

  const handleSelectAll = useCallback((isSelect: boolean) => {
    if (isSelect) {
      const sourceGroups = viewMode === 'item' ? itemModeGroups : filteredGroups;
      const ids = sourceGroups.flatMap(g => g.items.map(i => i.id));
      const next = new Set(ids);
      selectedIdsRef.current = next;
      setSelectedIds(next);
    } else {
      const next = new Set<string>();
      selectedIdsRef.current = next;
      setSelectedIds(next);
    }
  }, [filteredGroups, itemModeGroups, viewMode]);

  const applyItemCategoryLocally = useCallback((
    ids: string[],
    category: string,
    categoryEmoji: string,
    categoryClass: string,
    categoryId: string,
  ) => {
    const idSet = new Set(ids);
    setItemModeGroups((prev) => prev.map((group) => ({
      ...group,
      items: group.items.map((item) => idSet.has(item.id)
        ? { ...item, category, categoryEmoji, categoryClass, categoryId, isReviewed: true }
        : item),
    })));
    setItemChildrenByParent((prev) => {
      const next = { ...prev };
      ids.forEach((syntheticId) => {
        const [parentId, childId] = syntheticId.split('::');
        const rows = next[parentId];
        if (!rows) return;
        next[parentId] = rows.map((row) => row.id === childId
          ? { ...row, categoryId, categoryLabel: category, categoryEmoji, categoryClass }
          : row);
      });
      return next;
    });
  }, []);

  const persistCategorySelection = useCallback(async (
    ids: string[],
    categoryId: string,
  ) => {
    if (!currentEnvironmentId) {
      throw new Error('No active workspace');
    }

    const lineItems = ids.filter((id) => id.includes('::') && !id.startsWith('rec:'));
    const transactions = ids.filter((id) => !id.includes('::') && !id.startsWith('rec:'));

    await Promise.all([
      ...transactions.map((id) => updateTransactionCategory(currentEnvironmentId, id, categoryId)),
      ...lineItems.map((syntheticId) => updateTransactionCategory(
        currentEnvironmentId,
        syntheticId.split('::')[1],
        categoryId,
      )),
    ]);
  }, [currentEnvironmentId]);

  const handleCategoryChange = useCallback((id: string, category: string, categoryEmoji: string, categoryClass: string, categoryId?: string) => {
    const targetTransactionId = id.includes('::') ? id.split('::')[0] : id;
    const isLineItem = id.includes('::') && !id.startsWith('rec:');

    if (id.includes('::')) {
      if (categoryId) {
        applyItemCategoryLocally([id], category, categoryEmoji, categoryClass, categoryId);
      } else {
        setItemModeGroups((prev) => prev.map((group) => ({
          ...group,
          items: group.items.map((item) => item.id === id
            ? { ...item, category, categoryEmoji, categoryClass, isReviewed: true }
            : item),
        })));
      }
    }

    const localUpdate = isLineItem
      ? Promise.resolve()
      : updateTransaction(targetTransactionId, {
        category,
        categoryEmoji,
        categoryClass,
        ...(categoryId !== undefined ? { categoryId } : {}),
      });

    if (!categoryId || !currentEnvironmentId || id.startsWith('rec:')) return localUpdate;

    const isMobile = window.innerWidth < 768;
    if (isMobile) {
      setBulkCategorySaving(true);
      pushToast({ message: 'Saving category…', action: () => setToast(null), actionLabel: 'Dismiss' });
    }
    const save = isLineItem ? persistCategorySelection([id], categoryId) : localUpdate;
    void save
      .then(async () => {
        if (isMobile) {
          await reloadTransactions({ silent: true });
          pushToast({ message: 'Category saved', action: () => setToast(null), actionLabel: 'Dismiss' });
        }
      })
      .catch((saveError) => {
        console.error('Failed to persist category from the activity sheet:', saveError);
        if (isMobile) {
          pushToast({ message: 'Could not save category', action: () => setToast(null), actionLabel: 'Dismiss' });
          return reloadTransactions({ silent: true });
        }
        return undefined;
      })
      .finally(() => {
        if (isMobile) setBulkCategorySaving(false);
      });
    return save;
  }, [applyItemCategoryLocally, currentEnvironmentId, persistCategorySelection, pushToast, reloadTransactions, updateTransaction]);

  const handleBulkCategoryChange = useCallback((category: string, categoryEmoji: string, categoryClass: string, categoryId?: string) => {
    const selected = Array.from(selectedIdsRef.current).filter((id) => !id.startsWith('rec:'));
    const syntheticIds = selected.filter((id) => id.includes('::'));
    const normalIds = selected.filter((id) => !id.includes('::'));

    if (categoryId && syntheticIds.length > 0) {
      applyItemCategoryLocally(syntheticIds, category, categoryEmoji, categoryClass, categoryId);
    } else if (syntheticIds.length > 0) {
      const syntheticSet = new Set(syntheticIds);
      setItemModeGroups((prev) => prev.map((group) => ({
        ...group,
        items: group.items.map((item) => syntheticSet.has(item.id)
          ? { ...item, category, categoryEmoji, categoryClass, isReviewed: true }
          : item),
      })));
    }

    if (normalIds.length > 0) {
      bulkUpdateTransactions(normalIds, { category, categoryEmoji, categoryClass });
    }

    if (!categoryId || !currentEnvironmentId || selected.length === 0) return;

    const isMobile = window.innerWidth < 768;
    if (isMobile) {
      setBulkCategorySaving(true);
      pushToast({ message: 'Saving category…', action: () => setToast(null), actionLabel: 'Dismiss' });
    }
    void persistCategorySelection(selected, categoryId)
      .then(async () => {
        if (isMobile) {
          await reloadTransactions({ silent: true });
          pushToast({ message: 'Category saved', action: () => setToast(null), actionLabel: 'Dismiss' });
        }
      })
      .catch((saveError) => {
        console.error('Failed to persist bulk category:', saveError);
        if (isMobile) {
          pushToast({ message: 'Could not save category', action: () => setToast(null), actionLabel: 'Dismiss' });
          return reloadTransactions({ silent: true });
        }
        return undefined;
      })
      .finally(() => {
        if (isMobile) setBulkCategorySaving(false);
      });
  }, [applyItemCategoryLocally, bulkUpdateTransactions, currentEnvironmentId, persistCategorySelection, pushToast, reloadTransactions]);

  const syncParentTagsFromItemGroups = useCallback((
    nextGroups: TransactionGroup[],
    parentIds: string[],
  ) => {
    const uniqueParentIds = Array.from(new Set(parentIds));
    uniqueParentIds.forEach((parentId) => {
      const prefix = `${parentId}::`;
      const merged = new Set<string>();
      nextGroups.forEach((group) => {
        group.items.forEach((item) => {
          if (!item.id.startsWith(prefix)) return;
          (item.tagIds || []).forEach((tagId) => merged.add(tagId));
        });
      });
      updateTransaction(parentId, { tagIds: Array.from(merged) });
    });
  }, [updateTransaction]);

  const handleTagsChange = useCallback((id: string, tagIds: string[]) => {
    if (id.includes('::')) {
      const [parentId, childId] = id.split('::');
      // 1. Optimistically update itemModeGroups (instant UI feedback)
      setItemModeGroups((prev) =>
        prev.map((group) => ({
          ...group,
          items: group.items.map((item) =>
            item.id === id ? { ...item, tagIds } : item
          ),
        }))
      );

      // 2. Optimistically update itemChildrenByParent so any groups-driven
      //    rebuild doesn't revert to stale data
      if (childId) {
        setItemChildrenByParent((prev) => {
          const existing = prev[parentId];
          if (!existing) return prev;
          return {
            ...prev,
            [parentId]: existing.map((r) =>
              r.id === childId ? { ...r, tagIds } : r
            ),
          };
        });

        // 3. Persist to API directly — do NOT call updateTransaction so groups
        //    state is never touched and itemChildrenByParent reload is avoided
        if (!currentEnvironmentId) return Promise.resolve();
        const itemWrite = replaceTransactionTags(currentEnvironmentId, childId, tagIds);
        itemWrite.catch((err) => console.error('Failed to persist item tags:', err));
        return itemWrite.then(() => undefined);
      }
      return Promise.resolve();
    }
    const write = updateTransaction(id, { tagIds });
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return write.then(() => reloadTransactions({ silent: true }));
    }
    return write;
  }, [currentEnvironmentId, reloadTransactions, updateTransaction]);

  const handleGoalChange = useCallback((id: string, goalId: string | undefined) => {
    updateTransaction(id, { goalId });
  }, [updateTransaction]);

  const handleBulkTagsChange = useCallback((tagIds: string[]) => {
    bulkUpdateTransactions(Array.from(selectedIdsRef.current), { tagIds });
  }, [bulkUpdateTransactions]);

  const handleBulkTagToggle = useCallback((tagId: string) => {
    const selectedIdsNow = selectedIdsRef.current;
    const sourceGroups = viewMode === 'item' ? itemModeGroups : groups;
    const selectedTxs = sourceGroups.flatMap(g => g.items).filter(t => selectedIdsNow.has(t.id));
    const allHaveIt = selectedTxs.length > 0 && selectedTxs.every(t => (t.tagIds || []).includes(tagId));

    const selected = Array.from(selectedIdsNow);
    const syntheticIds = selected.filter((id) => id.includes('::'));
    const normalIds = selected.filter((id) => !id.includes('::'));

    if (syntheticIds.length > 0) {
      const syntheticSet = new Set(syntheticIds);
      const affectedParentIds = syntheticIds.map((id) => id.split('::')[0]);
      const childTagUpdates: Array<{ childId: string; tagIds: string[] }> = [];
      setItemModeGroups((prev) => {
        const next = prev.map((group) => ({
          ...group,
          items: group.items.map((item) => {
            if (!syntheticSet.has(item.id)) return item;
            const [, childId = ''] = item.id.split('::');
            const current = item.tagIds || [];
            const updatedTagIds = allHaveIt
              ? current.filter(id => id !== tagId)
              : (current.includes(tagId) ? current : [...current, tagId]);
            if (childId) {
              childTagUpdates.push({ childId, tagIds: updatedTagIds });
            }
            return { ...item, tagIds: updatedTagIds };
          }),
        }));
        syncParentTagsFromItemGroups(next, affectedParentIds);
        return next;
      });
      childTagUpdates.forEach(({ childId, tagIds }) => {
        updateTransaction(childId, { tagIds });
      });
    }

    if (normalIds.length > 0) {
      normalIds.forEach((id) => {
        const tx = selectedTxs.find((t) => t.id === id);
        if (!tx) return;
        const current = tx.tagIds || [];
        const next = allHaveIt
          ? current.filter(itemId => itemId !== tagId)
          : (current.includes(tagId) ? current : [...current, tagId]);
        updateTransaction(id, { tagIds: next });
      });
    }
  }, [groups, itemModeGroups, syncParentTagsFromItemGroups, updateTransaction, viewMode]);

  const handleBulkClearTags = useCallback(() => {
    const selected = Array.from(selectedIdsRef.current);
    const syntheticIds = selected.filter((id) => id.includes('::'));
    const normalIds = selected.filter((id) => !id.includes('::'));

    if (syntheticIds.length > 0) {
      const syntheticSet = new Set(syntheticIds);
      const affectedParentIds = syntheticIds.map((id) => id.split('::')[0]);
      const childTagUpdates: string[] = [];
      setItemModeGroups((prev) => {
        const next = prev.map((group) => ({
          ...group,
          items: group.items.map((item) => {
            if (!syntheticSet.has(item.id)) return item;
            const [, childId = ''] = item.id.split('::');
            if (childId) {
              childTagUpdates.push(childId);
            }
            return { ...item, tagIds: [] };
          }),
        }));
        syncParentTagsFromItemGroups(next, affectedParentIds);
        return next;
      });
      childTagUpdates.forEach((childId) => {
        updateTransaction(childId, { tagIds: [] });
      });
    }

    if (normalIds.length > 0) {
      bulkUpdateTransactions(normalIds, { tagIds: [] });
    }
  }, [bulkUpdateTransactions, syncParentTagsFromItemGroups]);

  const handleBulkGoalChange = useCallback((goalId: string | undefined) => {
    bulkUpdateTransactions(Array.from(selectedIdsRef.current), { goalId });
  }, [bulkUpdateTransactions]);

  const handleBulkRecurringToggle = useCallback(() => {
    if (selectedBaseTransactions.length === 0) return;

    if (bulkRecurringMode === 'unset') {
      removeRecurringSetup(selectedBaseTransactions);
      pushToast({ message: 'Recurring disabled for selection', action: () => { void reloadTransactions(); } });
      return;
    }

    applyRecurringSetup(selectedBaseTransactions);
    pushToast({ message: 'Recurring enabled for selection', action: () => { void reloadTransactions(); } });
  }, [selectedBaseTransactions, bulkRecurringMode, removeRecurringSetup, pushToast, reloadTransactions, applyRecurringSetup]);

  const handleBulkSetReviewed = useCallback(() => {
    const selected = Array.from(selectedIdsRef.current);
    if (selected.length === 0) return;

    const parentIds = Array.from(new Set(selected.map((id) => id.split('::')[0])));
    bulkUpdateTransactions(parentIds, { isReviewed: true });
    pushToast({ message: 'Marked selection as reviewed', action: () => { void reloadTransactions(); } });
  }, [bulkUpdateTransactions, pushToast, reloadTransactions]);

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
    pushToast({
      message: isNowReviewed ? 'Marked as reviewed' : 'Marked as unreviewed',
      action: () => toggleReview(id)
    });
  }, [groups, toggleReview, activeFilters, pushToast]);

  const handleDeleteTransaction = useCallback(async (id: string) => {
    const tx = groups.flatMap(g => g.items).find(item => item.id === id);
    if (tx?.recurringEventId && tx.recurringOccurrenceId) {
      unmarkOccurrence(tx.recurringEventId, tx.recurringOccurrenceId);
      if (activeId === id) setActiveId(null);
      if (selectedItem?.parentId === id) setSelectedItem(null);
      setSelectedIds(prev => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        selectedIdsRef.current = next;
        return next;
      });
      pushToast({ message: 'Recurring occurrence removed', action: () => { void reloadTransactions(); } });
      return;
    }

    await removeTransaction(id);
    if (activeId === id) setActiveId(null);
    if (selectedItem?.parentId === id) setSelectedItem(null);
    setSelectedIds(prev => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      selectedIdsRef.current = next;
      return next;
    });
    pushToast({ message: 'Transaction deleted', action: () => { void reloadTransactions(); } });
  }, [groups, unmarkOccurrence, removeTransaction, reloadTransactions, pushToast, activeId, setActiveId, selectedItem, setSelectedItem]);

  const handleBulkDelete = useCallback(async () => {
    const selected = Array.from(selectedIdsRef.current);
    if (selected.length === 0) return;

    const parentIds = Array.from(new Set(selected.map((id) => id.split('::')[0])));
    await Promise.all(parentIds.map((id) => handleDeleteTransaction(id)));
    const next = new Set<string>();
    selectedIdsRef.current = next;
    setSelectedIds(next);
    pushToast({ message: `Deleted ${parentIds.length} transaction${parentIds.length === 1 ? '' : 's'}`, action: () => { void reloadTransactions(); } });
  }, [handleDeleteTransaction, pushToast, reloadTransactions]);

  // effects at lower priority

  const handleSaveNewTransaction = useCallback(async (data: CreateTransactionPayload) => {
    if (!currentEnvironmentId) {
      throw new Error('No active environment selected');
    }

    try {
      await createTransaction(currentEnvironmentId, data);
    } catch (saveError) {
      enqueuePendingTransaction(currentEnvironmentId, data);
      throw saveError;
    }
    await reloadTransactions();
    setIsModalOpen(false);
  }, [currentEnvironmentId, reloadTransactions]);

  const handleProcessInBackground = useCallback((file: File, accountId: string) => {
    startBackgroundReceiptScan(file, accountId);
    // Keep the modal open while the scan is fast: if it finishes within 5s,
    // the form switches to the review state in place. Otherwise we move it to
    // the background and let the global toast take over.
    window.setTimeout(() => {
      setIsReceiptModalOpen((open) => {
        if (open && backgroundScanStatusRef.current === 'processing') {
          notifyBackgroundMinimized();
          return false;
        }
        return open;
      });
    }, 5000);
  }, [startBackgroundReceiptScan, notifyBackgroundMinimized]);

  // Auto re-open the modal when the background scan finishes while user is on
  // the transactions page (so they immediately see the review).
  useEffect(() => {
    if (backgroundReceiptScan.status === 'done' && !isReceiptModalOpen) {
      setReceiptEditTransactionId(null);
      setIsReceiptModalOpen(true);
    }
  }, [backgroundReceiptScan.status, isReceiptModalOpen]);

  const backgroundScanStatusRef = useRef(backgroundReceiptScan.status);
  useEffect(() => {
    backgroundScanStatusRef.current = backgroundReceiptScan.status;
  }, [backgroundReceiptScan.status]);

  const openReceiptUpload = useCallback((transactionId: string | null = null) => {
    setReceiptEditTransactionId(transactionId);
    setIsReceiptModalOpen(true);
  }, []);

  const handleMobileSplitEvenly = useCallback(async (id: string) => {
    if (!currentEnvironmentId) return;
    const parentId = id.includes('::') ? id.split('::')[0] : id;
    const tx = allUnfilteredTransactions.find((item) => item.id === parentId);
    if (!tx) {
      pushToast({ message: 'Transaction not found', action: () => setToast(null), actionLabel: 'Dismiss' });
      return;
    }
    const total = getNumericAmount(tx);
    if (!(total > 0)) {
      pushToast({ message: 'This transaction cannot be split evenly', action: () => setToast(null), actionLabel: 'Dismiss' });
      return;
    }
    const half = Number((total / 2).toFixed(2));
    const remainder = Number((total - half).toFixed(2));
    try {
      await replaceTransactionItems(currentEnvironmentId, parentId, {
        items: [
          { name: `${tx.merchant} A`, categoryId: tx.categoryId || undefined, amount: half },
          { name: `${tx.merchant} B`, categoryId: tx.categoryId || undefined, amount: remainder },
        ],
      });
      await reloadTransactions();
      pushToast({ message: 'Split evenly', action: () => setToast(null), actionLabel: 'Dismiss' });
    } catch (splitError) {
      console.error('Failed to split transaction evenly:', splitError);
      pushToast({ message: 'Could not split this transaction', action: () => setToast(null), actionLabel: 'Dismiss' });
    }
  }, [allUnfilteredTransactions, currentEnvironmentId, pushToast, reloadTransactions]);

  const handleRefreshTransactions = useCallback(async () => {
    if (!currentEnvironmentId || syncing) return;
    setSyncing(true);
    try {
      const status = await syncTransactions(currentEnvironmentId);
      setListRefreshKey((key) => key + 1);
      await reloadTransactions();
      const message = status.pending === 0
        ? 'Sync now finished'
        : `${status.pending} payment${status.pending === 1 ? '' : 's'} still waiting to upload`;
      pushToast({ message, action: () => setToast(null), actionLabel: 'Dismiss' });
    } catch (syncError) {
      console.error('Sync now failed:', syncError);
      pushToast({ message: 'Could not reach the server', action: () => setToast(null), actionLabel: 'Dismiss' });
    } finally {
      setSyncing(false);
    }
  }, [currentEnvironmentId, pushToast, reloadTransactions, syncing]);

  const handleOpenSplit = useCallback((mode: 'even' | 'custom') => {
    const target = selectedTransaction || allTransactions[0] || null;
    if (!target) {
      return;
    }

    if (!selectedTransaction) {
      setActiveId(target.id);
      const next = new Set([target.id]);
      selectedIdsRef.current = next;
      setSelectedIds(next);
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
    setOnScanReceipt(() => {
      setReceiptEditTransactionId(null);
      setIsReceiptModalOpen(true);
    });
    setOnTransactionsViewModeChange((mode) => setViewMode(mode));
    return () => {
      setOnAddTransaction(undefined);
      setOnAddFilter(undefined);
      setOnSearch(undefined);
      setOnSplitTransaction(undefined);
      setOnScanReceipt(undefined);
      setOnTransactionsViewModeChange(undefined);
    };
  }, [setOnAddTransaction, setOnAddFilter, setOnSearch, setOnSplitTransaction, setOnScanReceipt, setOnTransactionsViewModeChange, handleOpenSplit]);

  useEffect(() => {
    setTransactionsViewMode(viewMode);
    return () => setTransactionsViewMode(undefined);
  }, [viewMode, setTransactionsViewMode]);

  useEffect(() => {
    if (!selectedTransaction) {
      setOnDeleteTransaction(undefined);
      return;
    }
    const targetId = selectedTransaction.id.split('::')[0];
    setOnDeleteTransaction(() => {
      void handleDeleteTransaction(targetId);
    });
    return () => setOnDeleteTransaction(undefined);
  }, [selectedTransaction, setOnDeleteTransaction, handleDeleteTransaction]);

  // Keyboard Navigation & Hotkeys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      const sourceGroups = viewMode === 'item' ? itemModeGroups : filteredGroups;
      const allIds = sourceGroups.flatMap(g => g.items.map(i => i.id));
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
  }, [activeId, filteredGroups, itemModeGroups, viewMode, handleToggleReview, handleRowClick]);

  const [isMobileSwitcherVisible, setIsMobileSwitcherVisible] = useState(false);
  const switcherHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleHideMobileSwitcher = useCallback(() => {
    if (switcherHideTimerRef.current) {
      clearTimeout(switcherHideTimerRef.current);
    }
    switcherHideTimerRef.current = setTimeout(() => {
      setIsMobileSwitcherVisible(false);
      switcherHideTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (switcherHideTimerRef.current) {
        clearTimeout(switcherHideTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isModalOpen || isReceiptModalOpen) {
      setIsMobileAddMenuOpen(false);
    }
  }, [isModalOpen, isReceiptModalOpen]);

  return (
    <div className="flex flex-1 overflow-hidden font-manrope bg-[#010810] pb-20 md:pb-0">
      {/* ── LEFT PANEL: Transaction Feed ── */}
      <div className={`
        flex-1 flex flex-col overflow-hidden 
        ${selectedTransaction ? 'hidden md:flex' : 'flex'}
        md:w-1/2
      `}>
        <TransactionFeed
          groups={viewMode === 'item' ? itemModeGroups : filteredGroups}
          viewMode={viewMode}
          loading={viewMode === 'item' ? itemModeLoading : loading}
          error={viewMode === 'item' ? itemModeError : error}
          activeId={activeId}
          selectedIds={selectedIds}
          onSelect={handleRowClick}
          onOpen={handleRowOpen}
          onToggleSelect={handleToggleSelect}
          onSelectAll={handleSelectAll}
          onBulkCategoryChange={handleBulkCategoryChange}
          onBulkTagToggle={handleBulkTagToggle}
          onBulkClearTags={handleBulkClearTags}
          onBulkGoalChange={handleBulkGoalChange}
          onBulkSetReviewed={handleBulkSetReviewed}
          onBulkDelete={() => { void handleBulkDelete(); }}
          onBulkRecurringToggle={handleBulkRecurringToggle}
          bulkRecurringMode={bulkRecurringMode}
          activeFilters={activeFilters}
          onRemoveFilter={handleRemoveFilter}
          onAddFilterClick={onOpenFilterMenu}
          onCategoryChange={handleCategoryChange}
          bulkCategorySaving={bulkCategorySaving}
          onTagsChange={handleTagsChange}
          onItemSelect={handleItemSelect}
          activeItemId={selectedItem?.item.id ?? null}
          sortConfig={sortConfig}
          onRemoveSort={() => setSortConfig(null)}
          hideMobileSummary={isMobileSwitcherVisible}
          suppressFeedStates={false}
          onAddTransactionClick={() => setIsMobileAddMenuOpen((open) => !open)}
          onSplitEvenly={(id) => { void handleMobileSplitEvenly(id); }}
          onUploadReceipt={(id) => openReceiptUpload(id.includes('::') ? id.split('::')[0] : id)}
          onRefresh={() => { void handleRefreshTransactions(); }}
          syncing={syncing}
        />
      </div>

      {/* Mobile bottom controls: replace nav area while visible */}
      <div className="md:hidden">
        <div
          className={`fixed bottom-0 left-0 right-0 z-[95] border-t border-white/[0.07] bg-[#050b14] pb-[max(env(safe-area-inset-bottom),6px)] pt-2 px-3 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isMobileSwitcherVisible
              ? 'translate-y-0 opacity-100'
              : 'translate-y-full opacity-0 pointer-events-none'
          }`}
          aria-hidden={!isMobileSwitcherVisible}
          onPointerDown={() => {
            if (!isMobileSwitcherVisible) return;
            scheduleHideMobileSwitcher();
          }}
        >
            <div className="mx-auto flex w-full max-w-[340px] items-center gap-2">
              <div className="relative h-9 flex-1 rounded-full border border-white/10 bg-[linear-gradient(180deg,#0d1a2e_0%,#0a1424_100%)] p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_6px_14px_rgba(0,0,0,0.42)]">
                <span
                  className="absolute left-0.5 top-0.5 h-8 w-[calc(50%-2px)] rounded-full border border-[#8db8ff44] bg-[linear-gradient(180deg,#2e5ea7_0%,#244d8a_100%)] shadow-[0_5px_12px_rgba(23,66,130,0.42)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ transform: viewMode === 'item' ? 'translateX(100%)' : 'translateX(0)' }}
                />

                <button
                  type="button"
                  onClick={() => {
                    setViewMode('transaction');
                    setIsMobileSwitcherVisible(true);
                    scheduleHideMobileSwitcher();
                  }}
                  className={`relative z-10 inline-flex h-8 w-1/2 items-center justify-center gap-1 rounded-full text-[11px] font-bold tracking-[0.15px] transition-colors ${viewMode === 'transaction' ? 'text-white' : 'text-[#6d85ad]'}`}
                >
                  <span className="material-symbols-outlined text-[13px] leading-none">receipt_long</span>
                  Transaction
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('item');
                    setIsMobileSwitcherVisible(true);
                    scheduleHideMobileSwitcher();
                  }}
                  className={`relative z-10 inline-flex h-8 w-1/2 items-center justify-center gap-1 rounded-full text-[11px] font-bold tracking-[0.15px] transition-colors ${viewMode === 'item' ? 'text-white' : 'text-[#6d85ad]'}`}
                >
                  <span className="material-symbols-outlined text-[13px] leading-none">list_alt</span>
                  Item
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsMobileAddMenuOpen((open) => !open);
                  setIsMobileSwitcherVisible(true);
                  scheduleHideMobileSwitcher();
                }}
                aria-label="Add transaction"
                className="h-9 w-9 shrink-0 rounded-full border border-[#7faef755] bg-[linear-gradient(180deg,#2e5ea7_0%,#244d8a_100%)] text-white shadow-[0_6px_12px_rgba(23,66,130,0.4)] active:scale-95 transition-transform"
              >
                <span className="material-symbols-outlined text-[18px] leading-none">add</span>
              </button>
            </div>
          </div>

        {!selectedTransaction && (
          <div className="fixed left-1/2 -translate-x-1/2 z-[95] pointer-events-none bottom-[calc(max(env(safe-area-inset-bottom),6px)+48px)]">
            <button
              type="button"
              onClick={() => {
                if (isMobileSwitcherVisible) {
                  setIsMobileSwitcherVisible(false);
                } else {
                  setIsMobileSwitcherVisible(true);
                  scheduleHideMobileSwitcher();
                }
              }}
              aria-label={isMobileSwitcherVisible ? 'Hide quick controls' : 'Show quick controls'}
              className="pointer-events-auto relative h-2 w-12 rounded-[4px] border border-white/[0.08] bg-[#070f1d]/38 backdrop-blur-[3px] shadow-[0_0_0_1px_rgba(159,200,255,0.12),0_0_8px_rgba(80,150,255,0.18)] active:scale-95 transition-transform"
            >
              <span
                className={`absolute left-1/2 -translate-x-1/2 bottom-[-2px] h-[1px] w-4 rounded-full bg-[#8fb6ee] transition-opacity ${isMobileSwitcherVisible ? 'opacity-90' : 'opacity-0'}`}
              />
            </button>
          </div>
        )}
      </div>

      <PanelDivider className="hidden md:block" />

      {/* ── RIGHT PANEL: Transaction Detail ── */}
      <div className={`
        flex-1 flex flex-col overflow-hidden bg-[#020914]/30 
        ${!selectedTransaction ? 'hidden md:flex' : 'flex'}
        md:w-1/2
      `}>
        <div id="tx-detail-back-bar" className="md:hidden fixed left-0 right-0 bottom-0 z-[110] border-t border-white/5 bg-[#050b14]/95 backdrop-blur-sm pb-[max(env(safe-area-inset-bottom),16px)] pt-3 px-4 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] grid grid-cols-3 items-center">
          <div className="col-span-1"></div>
          <div className="col-span-1 flex justify-center">
            <span className="text-[13px] font-bold tracking-wide text-white whitespace-nowrap">Transaction detail</span>
          </div>
          <div className="col-span-1 flex justify-end">
            <button
              type="button"
              onClick={() => {
                setActiveId(null);
                setSelectedItem(null);
                const next = new Set<string>();
                selectedIdsRef.current = next;
                setSelectedIds(next);
              }}
              aria-label="Back to transactions"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#101a2b] border border-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.18)] text-[14px] font-semibold text-[#8a94a6] hover:text-white hover:bg-[#18243a] active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-[18px] leading-none">arrow_back</span>
              <span>Back</span>
            </button>
          </div>
        </div>
        <TransactionDetail
          transaction={selectedTransaction}
          itemContext={itemContext}
          itemChildrenByParent={itemChildrenByParent}
          onTagsChange={(tagIds) => {
            if (!selectedTransaction) return Promise.resolve();
            return handleTagsChange(selectedTransaction.id.split('::')[0], tagIds);
          }}
          onGoalChange={(goalId) => selectedTransaction && handleGoalChange(selectedTransaction.id.split('::')[0], goalId)}
          onToggleReview={() => selectedTransaction && handleToggleReview(selectedTransaction.id.split('::')[0])}
          onClose={() => {
            setActiveId(null);
            setSelectedItem(null);
            const next = new Set<string>();
            selectedIdsRef.current = next;
            setSelectedIds(next);
          }}
          onIdentityChange={handleIdentityChange}
          onCategoryChange={handleCategoryChange}
        />
      </div>

      {isMobileAddMenuOpen && (
        <div className="md:hidden fixed inset-0 z-[920]" onClick={() => setIsMobileAddMenuOpen(false)}>
          <div
            className="absolute bottom-0 left-0 right-0 rounded-t-2xl border-t border-white/10 bg-[#0a1425] shadow-[0_-24px_60px_rgba(0,0,0,0.8)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-9 h-1 rounded-full bg-white/20" />
            </div>
            <div className="p-3 space-y-2 pb-8">
              <button
                type="button"
                onClick={() => {
                  setIsMobileAddMenuOpen(false);
                  setIsModalOpen(true);
                }}
                className="w-full h-14 px-5 flex items-center gap-4 rounded-xl bg-white/[0.04] border border-white/[0.08] text-left text-[15px] font-semibold text-white hover:bg-white/[0.07] transition-colors"
              >
                <span className="material-symbols-outlined text-[22px] text-[#8fb6ee]">add</span>
                Add manual
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMobileAddMenuOpen(false);
                  openReceiptUpload(null);
                }}
                className="w-full h-14 px-5 flex items-center gap-4 rounded-xl bg-white/[0.04] border border-white/[0.08] text-left text-[15px] font-semibold text-white hover:bg-white/[0.07] transition-colors"
              >
                <span className="material-symbols-outlined text-[22px] text-[#8fb6ee]">photo_camera</span>
                Add from receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- Undo Toast --- */}
      {toast && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[1000] flex items-center gap-4 px-6 py-3 bg-[#0a1425] border border-white/10 rounded-2xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] animate-in fade-in slide-in-from-bottom-4 duration-300">
          <span className="text-[13px] font-bold text-white/80">{toast.message}</span>
          <button
            onClick={() => { toast.action(); setToast(null); }}
            className="text-[11px] font-extrabold text-[#5b96f1] uppercase tracking-[1px] hover:text-white transition-colors"
          >
            {toast.actionLabel || 'Undo'}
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

      {backgroundReceiptScan.status === 'error' && null}

      <TransactionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="New Transaction"
        mobileMode="sheet"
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
          onClose={() => {
            setReceiptEditTransactionId(null);
            setIsReceiptModalOpen(false);
          }}
          title="Scan Receipt"
          size="wide"
          mobileMode="sheet"
        >
          <ReceiptScanForm
            environmentId={currentEnvironmentId}
            existingTransactionId={receiptEditTransactionId ?? undefined}
            initialDraft={backgroundReceiptScan.status === 'done' ? backgroundReceiptScan.draft : undefined}
            initialFileName={backgroundReceiptScan.fileName}
            initialFile={pendingRetryFile ?? undefined}
            initialAccountId={
              (receiptEditTransactionId
                ? allUnfilteredTransactions.find((item) => item.id === receiptEditTransactionId)?.accountId
                : undefined) || backgroundReceiptScan.defaultAccountId
            }
            backgroundStatus={backgroundReceiptScan.status}
            backgroundError={backgroundReceiptScan.error}
            onProcessInBackground={handleProcessInBackground}
            onPersisted={() => reloadTransactions()}
            onSaved={async () => {
              await reloadTransactions();
              resetBackgroundReceiptScan();
              setPendingRetryFile(null);
              clearPendingRetryReceipt();
              setReceiptEditTransactionId(null);
              setIsReceiptModalOpen(false);
            }}
            onOpenTransaction={(transactionId) => {
              setPendingRetryFile(null);
              clearPendingRetryReceipt();
              setReceiptEditTransactionId(null);
              setIsReceiptModalOpen(false);
              handleRowClick(transactionId);
            }}
            onCancel={() => {
              setPendingRetryFile(null);
              clearPendingRetryReceipt();
              setReceiptEditTransactionId(null);
              setIsReceiptModalOpen(false);
            }}
          />
        </TransactionModal>
      )}
    </div>
  );
}

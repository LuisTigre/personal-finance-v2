import React, { createContext, useContext, useState, useCallback, useMemo, useEffect, useRef } from 'react';
import type { Transaction, TransactionGroup } from '../data/transactions';
import type { TransactionTotalsResponse } from '../api/transactionService';
import { deleteTransaction, listTransactions, replaceTransactionTags, updateTransactionCategory, updateTransactionReviewStatus } from '../api/transactionService';
import { buildTransactionsView, formatCurrency, groupTransactions } from '../lib/transactions';
import { useRules } from './RulesContext';
import { useEnvironment } from './EnvironmentContext';
import { useAuth } from './AuthContext';
import { useRecurringEvents } from './RecurringEventsContext';

const RECURRING_TX_ID_PREFIX = 'rec:';

function buildRecurringSyntheticTransactions(
  events: ReturnType<typeof useRecurringEvents>['events'],
  currencyCode: string,
): Transaction[] {
  return events.flatMap((event) =>
    event.occurrences.map((occurrence) => {
      const date = new Date(`${occurrence.date}T12:00:00`);
      const transactionDate = date.toISOString();
      const amountValue = Math.abs(Number(occurrence.amount) || 0);

      return {
        id: `${RECURRING_TX_ID_PREFIX}${event.id}:${occurrence.id}`,
        recurringEventId: event.id,
        recurringOccurrenceId: occurrence.id,
        merchant: event.name,
        account: 'Recurring',
        category: event.category,
        categoryEmoji: event.categoryEmoji,
        categoryClass: event.categoryClass,
        amount: formatCurrency(amountValue, currencyCode),
        amountValue,
        currency: currencyCode,
        date: new Intl.DateTimeFormat('en-US', {
          weekday: 'long',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }).format(date),
        transactionDate,
        income: false,
        type: 'EXPENSE',
        tagIds: [],
        isReviewed: event.autoReviewType === 'always',
        isRecurring: true,
        status: 'BOOKED',
        description: `Recurring occurrence (${event.name})`,
        categoryId: event.categoryId,
        isItemized: false,
        itemCount: 0,
      };
    }),
  );
}

function mergeRecurringIntoGroups(baseGroups: TransactionGroup[], recurringItems: Transaction[]): TransactionGroup[] {
  const withoutRecurring = baseGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.id.startsWith(RECURRING_TX_ID_PREFIX)),
    }))
    .filter((group) => group.items.length > 0);

  const mergedItems = [...withoutRecurring.flatMap((group) => group.items), ...recurringItems];
  return groupTransactions(mergedItems);
}

interface TransactionsContextType {
  groups: TransactionGroup[];
  loading: boolean;
  error: string | null;
  totals: TransactionTotalsResponse | null;
  reloadTransactions: (options?: { silent?: boolean }) => Promise<void>;
  updateTransaction: (id: string, updates: Partial<Transaction>) => Promise<void>;
  bulkUpdateTransactions: (ids: string[], updates: Partial<Transaction>) => void;
  toggleReview: (id: string) => void;
  reapplyRules: () => void;
  removeTransaction: (id: string) => Promise<void>;
}

const TransactionsContext = createContext<TransactionsContextType | undefined>(undefined);

export function TransactionsProvider({ children }: { children: React.ReactNode }) {
  const [groups, setGroups] = useState<TransactionGroup[]>([]);
  const loadRequestRef = useRef(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totals, setTotals] = useState<TransactionTotalsResponse | null>(null);
  const { applyRules } = useRules();
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { events } = useRecurringEvents();
  const recurringCurrency = currentEnvironment?.baseCurrency || 'PLN';

  const recurringSyntheticTransactions = useMemo(
    () => buildRecurringSyntheticTransactions(events, recurringCurrency),
    [events, recurringCurrency],
  );

  const mergedGroups = useMemo(
    () => mergeRecurringIntoGroups(groups, recurringSyntheticTransactions),
    [groups, recurringSyntheticTransactions],
  );

  const mergedTotals = useMemo(() => {
    if (!totals) return totals;
    const recurringExpense = recurringSyntheticTransactions.reduce((sum, tx) => sum + (tx.amountValue || 0), 0);
    return {
      ...totals,
      totalExpense: totals.totalExpense + recurringExpense,
      net: totals.net - recurringExpense,
    };
  }, [totals, recurringSyntheticTransactions]);

  const loadTransactions = useCallback(async (options?: { silent?: boolean }) => {
    if (authLoading) {
      return;
    }

    const requestId = ++loadRequestRef.current;

    if (!isAuthenticated) {
      setGroups([]);
      setTotals(null);
      setError('Sign in to load transactions.');
      setLoading(false);
      return;
    }

    if (!currentEnvironmentId) {
      setGroups([]);
      setTotals(null);
      setError(null);
      setLoading(false);
      return;
    }

    if (!options?.silent) {
      setLoading(true);
    }
    setError(null);

    try {
      const response = await listTransactions(currentEnvironmentId);
      if (requestId !== loadRequestRef.current) {
        return;
      }
      const view = buildTransactionsView(response, recurringCurrency);
      const withRules = view.groups.map((group) => ({
        ...group,
        items: group.items.map((item) => {
          if (item.categoryId || item.isReviewed) {
            return item;
          }
          const updates = applyRules(item);
          return updates ? { ...item, ...updates } : item;
        }),
      }));

      setGroups(withRules);
      setTotals(view.totals);
    } catch (loadError) {
      if (requestId !== loadRequestRef.current) {
        return;
      }
      const status = (loadError as { response?: { status?: number } })?.response?.status;
      if (status === 401) {
        setGroups([]);
        setTotals(null);
        setError('Your session expired. Sign in again to load transactions.');
        setLoading(false);
        return;
      }

      console.error('Failed to load transactions:', loadError);
      setGroups([]);
      setTotals(null);
      setError('Unable to load transactions for this workspace.');
    } finally {
      if (requestId === loadRequestRef.current) {
        setLoading(false);
      }
    }
  }, [authLoading, isAuthenticated, currentEnvironmentId, applyRules]);

  useEffect(() => {
    let isMounted = true;

    void loadTransactions().catch(() => {
      if (!isMounted) {
        return;
      }
    });

    return () => {
      isMounted = false;
    };
  }, [loadTransactions]);

  const updateTransaction = useCallback((id: string, updates: Partial<Transaction>): Promise<void> => {
    setGroups(prev => prev.map(group => ({
      ...group,
      items: group.items.map(item => item.id === id ? { ...item, ...updates } : item)
    })));

    const writes: Promise<unknown>[] = [];

    if (currentEnvironmentId && Object.prototype.hasOwnProperty.call(updates, 'tagIds')) {
      const tagsWrite = replaceTransactionTags(currentEnvironmentId, id, updates.tagIds || []);
      tagsWrite.catch((saveError) => {
        console.error('Failed to persist transaction tags:', saveError);
      });
      writes.push(tagsWrite);
    }
    if (currentEnvironmentId && Object.prototype.hasOwnProperty.call(updates, 'categoryId') && updates.categoryId !== undefined) {
      const categoryWrite = updateTransactionCategory(currentEnvironmentId, id, updates.categoryId || null);
      categoryWrite.catch((saveError) => {
        console.error('Failed to persist transaction category:', saveError);
      });
      writes.push(categoryWrite);
    }

    return Promise.all(writes).then(() => undefined);
  }, [currentEnvironmentId]);

  const bulkUpdateTransactions = useCallback((ids: string[], updates: Partial<Transaction>) => {
    setGroups(prev => prev.map(group => ({
      ...group,
      items: group.items.map(item => ids.includes(item.id) ? { ...item, ...updates } : item)
    })));

    if (currentEnvironmentId && Object.prototype.hasOwnProperty.call(updates, 'tagIds')) {
      ids.forEach((id) => {
        void replaceTransactionTags(currentEnvironmentId, id, updates.tagIds || [])
          .catch((saveError) => {
            console.error('Failed to persist transaction tags:', saveError);
          });
      });
    }
    if (currentEnvironmentId && Object.prototype.hasOwnProperty.call(updates, 'categoryId') && updates.categoryId !== undefined) {
      ids.forEach((id) => {
        void updateTransactionCategory(currentEnvironmentId, id, updates.categoryId || null)
          .catch((saveError) => {
            console.error('Failed to persist transaction category:', saveError);
          });
      });
    }
    if (currentEnvironmentId && Object.prototype.hasOwnProperty.call(updates, 'isReviewed')) {
      ids.forEach((id) => {
        void updateTransactionReviewStatus(currentEnvironmentId, id.split('::')[0], updates.isReviewed!!)
          .catch((saveError) => {
            console.error('Failed to persist transaction review status:', saveError);
          });
      });
    }
  }, [currentEnvironmentId]);

  const toggleReview = useCallback((id: string) => {
    let nextStatus: boolean | null = null;

    setGroups(prev => {
      const updated = prev.map(group => ({
        ...group,
        items: group.items.map(item => {
          if (item.id === id) {
            nextStatus = !item.isReviewed;
            return { ...item, isReviewed: nextStatus };
          }
          return item;
        })
      }));

      if (nextStatus === null) {
        console.error('[toggleReview] TRANSACTION NOT FOUND in groups for id:', id);
      }

      return updated;
    });

    // We need to call the API after setGroups schedules the update.
    // Use a microtask to read nextStatus after the updater runs.
    setTimeout(() => {
      if (nextStatus === null || !currentEnvironmentId) {
        if (!currentEnvironmentId) console.error('[toggleReview] NO currentEnvironmentId — skipping API call!');
        return;
      }
      const reviewed = nextStatus as boolean;
      void updateTransactionReviewStatus(currentEnvironmentId, id.split('::')[0], reviewed)
        .then((resp) => console.log('[toggleReview] API success, response isReviewed:', resp.isReviewed))
        .catch((err) => {
          console.error('[toggleReview] API FAILED:', err?.response?.status, err?.response?.data || err?.message);
          // Revert on failure
          setGroups(prev => prev.map(group => ({
            ...group,
            items: group.items.map(item =>
              item.id === id ? { ...item, isReviewed: !reviewed } : item
            )
          })));
        });
    }, 0);
  }, [currentEnvironmentId]);

  const reapplyRules = useCallback(() => {
    setGroups(prev => prev.map(group => ({
      ...group,
      items: group.items.map(item => {
        const updates = applyRules(item);
        return updates ? { ...item, ...updates } : item;
      })
    })));
  }, [applyRules]);

  const removeTransaction = useCallback(async (id: string) => {
    if (!currentEnvironmentId) {
      throw new Error('No active workspace selected.');
    }
    const realId = id.split('::')[0];
    const previousGroups = groups;
    setGroups(prev =>
      prev
        .map(group => ({
          ...group,
          items: group.items.filter(item => item.id.split('::')[0] !== realId),
        }))
        .filter(group => group.items.length > 0),
    );
    try {
      await deleteTransaction(currentEnvironmentId, realId);
    } catch (deleteError) {
      console.error('Failed to delete transaction:', deleteError);
      setGroups(previousGroups);
      throw deleteError;
    }
  }, [currentEnvironmentId, groups]);

  const value = useMemo(() => ({
    groups: mergedGroups,
    loading,
    error,
    totals: mergedTotals,
    reloadTransactions: loadTransactions,
    updateTransaction,
    bulkUpdateTransactions,
    toggleReview,
    reapplyRules,
    removeTransaction,
  }), [mergedGroups, loading, error, mergedTotals, loadTransactions, updateTransaction, bulkUpdateTransactions, toggleReview, reapplyRules, removeTransaction]);

  return (
    <TransactionsContext.Provider value={value}>
      {children}
    </TransactionsContext.Provider>
  );
}

export function useTransactions() {
  const context = useContext(TransactionsContext);
  if (context === undefined) {
    throw new Error('useTransactions must be used within a TransactionsProvider');
  }
  return context;
}

import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import type { Transaction, TransactionGroup } from '../data/transactions';
import type { TransactionTotalsResponse } from '../api/transactionService';
import { deleteTransaction, listTransactions, replaceTransactionTags, updateTransactionCategory } from '../api/transactionService';
import { buildTransactionsView } from '../lib/transactions';
import { useRules } from './RulesContext';
import { useEnvironment } from './EnvironmentContext';
import { useAuth } from './AuthContext';

interface TransactionsContextType {
  groups: TransactionGroup[];
  loading: boolean;
  error: string | null;
  totals: TransactionTotalsResponse | null;
  reloadTransactions: () => Promise<void>;
  updateTransaction: (id: string, updates: Partial<Transaction>) => void;
  bulkUpdateTransactions: (ids: string[], updates: Partial<Transaction>) => void;
  toggleReview: (id: string) => void;
  reapplyRules: () => void;
  removeTransaction: (id: string) => Promise<void>;
}

const TransactionsContext = createContext<TransactionsContextType | undefined>(undefined);

export function TransactionsProvider({ children }: { children: React.ReactNode }) {
  const [groups, setGroups] = useState<TransactionGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totals, setTotals] = useState<TransactionTotalsResponse | null>(null);
  const { applyRules } = useRules();
  const { currentEnvironmentId } = useEnvironment();
  const { isAuthenticated, loading: authLoading } = useAuth();

  const loadTransactions = useCallback(async () => {
    if (authLoading) {
      return;
    }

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

    setLoading(true);
    setError(null);

    try {
      const response = await listTransactions(currentEnvironmentId);
      const view = buildTransactionsView(response);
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
      setLoading(false);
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

  const updateTransaction = useCallback((id: string, updates: Partial<Transaction>) => {
    setGroups(prev => prev.map(group => ({
      ...group,
      items: group.items.map(item => item.id === id ? { ...item, ...updates } : item)
    })));

    if (currentEnvironmentId && Object.prototype.hasOwnProperty.call(updates, 'tagIds')) {
      void replaceTransactionTags(currentEnvironmentId, id, updates.tagIds || [])
        .catch((saveError) => {
          console.error('Failed to persist transaction tags:', saveError);
        });
    }
    if (currentEnvironmentId && Object.prototype.hasOwnProperty.call(updates, 'categoryId') && updates.categoryId !== undefined) {
      void updateTransactionCategory(currentEnvironmentId, id, updates.categoryId || null)
        .catch((saveError) => {
          console.error('Failed to persist transaction category:', saveError);
        });
    }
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
  }, [currentEnvironmentId]);

  const toggleReview = useCallback((id: string) => {
    setGroups(prev => prev.map(group => ({
      ...group,
      items: group.items.map(item => 
        item.id === id ? { ...item, isReviewed: !item.isReviewed } : item
      )
    })));
  }, []);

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
    groups,
    loading,
    error,
    totals,
    reloadTransactions: loadTransactions,
    updateTransaction,
    bulkUpdateTransactions,
    toggleReview,
    reapplyRules,
    removeTransaction,
  }), [groups, loading, error, totals, loadTransactions, updateTransaction, bulkUpdateTransactions, toggleReview, reapplyRules, removeTransaction]);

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

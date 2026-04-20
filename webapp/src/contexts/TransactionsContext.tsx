import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { TRANSACTIONS } from '../data/transactions';
import type { Transaction, TransactionGroup } from '../data/transactions';
import { useRules } from './RulesContext';

interface TransactionsContextType {
  groups: TransactionGroup[];
  updateTransaction: (id: string, updates: Partial<Transaction>) => void;
  bulkUpdateTransactions: (ids: string[], updates: Partial<Transaction>) => void;
  toggleReview: (id: string) => void;
  reapplyRules: () => void;
}

const TransactionsContext = createContext<TransactionsContextType | undefined>(undefined);

export function TransactionsProvider({ children }: { children: React.ReactNode }) {
  const [groups, setGroups] = useState<TransactionGroup[]>(TRANSACTIONS);
  const { applyRules } = useRules();

  const updateTransaction = useCallback((id: string, updates: Partial<Transaction>) => {
    setGroups(prev => prev.map(group => ({
      ...group,
      items: group.items.map(item => item.id === id ? { ...item, ...updates } : item)
    })));
  }, []);

  const bulkUpdateTransactions = useCallback((ids: string[], updates: Partial<Transaction>) => {
    setGroups(prev => prev.map(group => ({
      ...group,
      items: group.items.map(item => ids.includes(item.id) ? { ...item, ...updates } : item)
    })));
  }, []);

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

  const value = useMemo(() => ({
    groups,
    updateTransaction,
    bulkUpdateTransactions,
    toggleReview,
    reapplyRules
  }), [groups, updateTransaction, bulkUpdateTransactions, toggleReview, reapplyRules]);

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

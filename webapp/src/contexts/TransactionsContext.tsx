import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { TRANSACTIONS } from '../data/transactions';
import type { Transaction, TransactionGroup } from '../data/transactions';

interface TransactionsContextType {
  groups: TransactionGroup[];
  updateTransaction: (id: string, updates: Partial<Transaction>) => void;
  bulkUpdateTransactions: (ids: string[], updates: Partial<Transaction>) => void;
}

const TransactionsContext = createContext<TransactionsContextType | undefined>(undefined);

export function TransactionsProvider({ children }: { children: React.ReactNode }) {
  const [groups, setGroups] = useState<TransactionGroup[]>(TRANSACTIONS);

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

  const value = useMemo(() => ({
    groups,
    updateTransaction,
    bulkUpdateTransactions
  }), [groups, updateTransaction, bulkUpdateTransactions]);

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

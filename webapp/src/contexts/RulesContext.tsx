import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

import type { Transaction } from '../data/transactions';

export type Frequency = 'weekly' | 'bi-weekly' | 'monthly' | 'annually' | 'custom';
export type AutoReviewType = 'never' | 'exact' | 'always';

export interface Rule {
  id: string;
  pattern: string; // The merchant string to look for
  isRegex: boolean;
  frequency?: Frequency;
  amountRange?: { min: number; max: number };
  exactAmount?: number;
  dateConfig?: { type: 'specific' | 'any', days?: number[] };
  autoReviewType: AutoReviewType;
  updates: {
    category?: string;
    categoryEmoji?: string;
    categoryClass?: string;
    tagIds?: string[];
    goalId?: string;
    isRecurring?: boolean;
  };
}

interface RulesContextType {
  rules: Rule[];
  addRule: (rule: Omit<Rule, 'id'>) => void;
  removeRule: (id: string) => void;
  applyRules: (tx: Transaction) => (Partial<Rule['updates']> & { isReviewed?: boolean }) | null;
}

const RulesContext = createContext<RulesContextType | undefined>(undefined);

export function RulesProvider({ children }: { children: React.ReactNode }) {
  const [rules, setRules] = useState<Rule[]>(() => {
    const saved = localStorage.getItem('finance_rules');
    if (!saved) return [];
    try {
      // Basic migration: ensure autoReviewType exists
      const parsed = JSON.parse(saved);
      return parsed.map((r: any) => ({
        ...r,
        autoReviewType: r.autoReviewType || 'never'
      }));
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('finance_rules', JSON.stringify(rules));
  }, [rules]);

  const addRule = useCallback((newRule: Omit<Rule, 'id'>) => {
    setRules(prev => [...prev, { ...newRule, id: Math.random().toString(36).substr(2, 9) }]);
  }, []);

  const removeRule = useCallback((id: string) => {
    setRules(prev => prev.filter(r => r.id !== id));
  }, []);

  const applyRules = useCallback((tx: Transaction) => {
    for (const rule of rules) {
      let isMatch = false;
      
      // 1. Merchant Match
      if (rule.isRegex) {
        try {
          const regex = new RegExp(rule.pattern, 'i');
          isMatch = regex.test(tx.merchant);
        } catch (e) {
          console.error('Invalid rule regex:', rule.pattern);
        }
      } else {
        isMatch = tx.merchant.toLowerCase().includes(rule.pattern.toLowerCase());
      }

      if (!isMatch) continue;

      // 2. Amount Range Match
      if (rule.amountRange) {
        const val = parseFloat(tx.amount.replace(/[^0-9.]/g, '')) || 0;
        if (val < rule.amountRange.min || val > rule.amountRange.max) {
          continue;
        }
      }

      // 3. Exact Amount Match (for auto-review logic mostly)
      const currentAmt = parseFloat(tx.amount.replace(/[^0-9.]/g, '')) || 0;

      // 4. Construct Updates
      const results: Partial<Rule['updates']> & { isReviewed?: boolean } = { ...rule.updates };

      // 5. Hybrid Auto-Review Logic
      if (rule.autoReviewType === 'always') {
        results.isReviewed = true;
      } else if (rule.autoReviewType === 'exact' && rule.exactAmount) {
        if (Math.abs(currentAmt - rule.exactAmount) < 0.01) {
          results.isReviewed = true;
        } else {
          results.isReviewed = false; // Stay Blue if amount changed!
        }
      } else {
        results.isReviewed = false; // 'never'
      }

      return results;
    }
    return null;
  }, [rules]);

  return (
    <RulesContext.Provider value={{ rules, addRule, removeRule, applyRules }}>
      {children}
    </RulesContext.Provider>
  );
}

export function useRules() {
  const context = useContext(RulesContext);
  if (!context) {
    throw new Error('useRules must be used within a RulesProvider');
  }
  return context;
}

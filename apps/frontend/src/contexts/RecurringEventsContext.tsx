import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { Frequency } from './RulesContext';
import type { AutoReviewType } from './RulesContext';
import { useEnvironment } from './EnvironmentContext';
import { useAuth } from './AuthContext';
import categoryService, { type Category } from '../api/categoryService';
import { listTransactions } from '../api/transactionService';

export interface RecurringOccurrence {
  id: string;
  date: string; // ISO YYYY-MM-DD
  amount: number;
}

export interface RecurringEvent {
  id: string;
  name: string;
  icon: string;
  categoryId?: string;
  category: string;
  categoryEmoji: string;
  categoryClass: string;
  amount: number;
  frequency: Frequency;
  nextDate: string; // ISO YYYY-MM-DD
  createdAt?: string;
  source: 'rule' | 'manual';
  ruleId?: string;
  amountMode?: 'range' | 'exact' | 'any';
  autoReviewType?: AutoReviewType;
  isActive: boolean;
  occurrences: RecurringOccurrence[];
  notes?: string;
}

interface RecurringEventsContextType {
  events: RecurringEvent[];
  addEvent: (event: Omit<RecurringEvent, 'id' | 'occurrences'>) => RecurringEvent;
  updateEvent: (id: string, updates: Partial<Omit<RecurringEvent, 'id'>>) => void;
  removeEvent: (id: string) => void;
  markOccurred: (id: string, amount?: number) => RecurringOccurrence;
  unmarkOccurrence: (eventId: string, occurrenceId: string) => void;
}

const RecurringEventsContext = createContext<RecurringEventsContextType | undefined>(undefined);

function computeNextDate(fromDate: string, frequency: Frequency): string {
  const date = new Date(fromDate + 'T12:00:00'); // avoid timezone midnight issues
  switch (frequency) {
    case 'weekly':    date.setDate(date.getDate() + 7); break;
    case 'bi-weekly': date.setDate(date.getDate() + 14); break;
    case 'monthly':   date.setMonth(date.getMonth() + 1); break;
    case 'annually':  date.setFullYear(date.getFullYear() + 1); break;
    case 'custom':    date.setMonth(date.getMonth() + 1); break; // fallback
  }
  return date.toISOString().split('T')[0];
}

const STORAGE_KEY = 'finance_recurring_events';

export function RecurringEventsProvider({ children }: { children: React.ReactNode }) {
  const { currentEnvironmentId } = useEnvironment();
  const { isAuthenticated } = useAuth();
  const [events, setEvents] = useState<RecurringEvent[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    try {
      return JSON.parse(saved);
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  }, [events]);

  useEffect(() => {
    if (!isAuthenticated || !currentEnvironmentId || events.length === 0) {
      return;
    }

    let cancelled = false;

    const flattenCategories = (categories: Category[]): Category[] => categories.flatMap((cat) => [cat, ...flattenCategories(cat.subcategories || [])]);

    const normalizeName = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const findInferredCategoryId = (eventName: string, merchantCategoryMap: Map<string, string>): string | undefined => {
      const key = normalizeName(eventName);
      if (!key) return undefined;

      const exact = merchantCategoryMap.get(key);
      if (exact) return exact;

      const tokens = key.split(' ').filter((token) => token.length >= 4);
      let bestScore = 0;
      let bestCategoryId: string | undefined;

      merchantCategoryMap.forEach((categoryId, merchantKey) => {
        if (!merchantKey) return;

        let score = 0;
        if (merchantKey.includes(key) || key.includes(merchantKey)) {
          score = 2;
        } else if (tokens.length > 0) {
          const overlaps = tokens.filter((token) => merchantKey.includes(token)).length;
          if (overlaps > 0) score = overlaps;
        }

        if (score > bestScore) {
          bestScore = score;
          bestCategoryId = categoryId;
        }
      });

      return bestCategoryId;
    };

    const syncCategoryDisplay = async () => {
      try {
        const categories = await categoryService.listCategories(currentEnvironmentId);
        if (cancelled) return;

        const byId = new Map(flattenCategories(categories).map((cat) => [cat.id, cat]));
        const needsCategoryInference = events.some((event) => !event.categoryId && event.source === 'rule');
        const categoryIdByMerchant = new Map<string, string>();

        if (needsCategoryInference) {
          const txResponse = await listTransactions(currentEnvironmentId);
          if (cancelled) return;

          txResponse.items.forEach((tx) => {
            if (!tx.merchant || !tx.categoryId) return;
            const key = normalizeName(tx.merchant);
            if (!categoryIdByMerchant.has(key)) {
              categoryIdByMerchant.set(key, tx.categoryId);
            }
          });
        }

        setEvents((prev) => {
          let changed = false;
          const next = prev.map((event) => {
            const inferredCategoryId = !event.categoryId && event.source === 'rule'
              ? findInferredCategoryId(event.name, categoryIdByMerchant)
              : undefined;

            const effectiveCategoryId = event.categoryId || inferredCategoryId;
            const category = effectiveCategoryId ? byId.get(effectiveCategoryId) : undefined;

            if (!effectiveCategoryId && !category) return event;

            const nextName = category ? category.name.toUpperCase() : event.category;
            const nextEmoji = category?.emoji || event.categoryEmoji;
            const nextClass = category?.colorClass || event.categoryClass;

            if (
              event.categoryId === effectiveCategoryId
              && event.category === nextName
              && event.categoryEmoji === nextEmoji
              && event.categoryClass === nextClass
            ) {
              return event;
            }

            changed = true;
            return {
              ...event,
              categoryId: effectiveCategoryId,
              category: nextName,
              categoryEmoji: nextEmoji,
              categoryClass: nextClass,
            };
          });

          return changed ? next : prev;
        });
      } catch (error) {
        console.error('Failed to sync recurring category display from database:', error);
      }
    };

    void syncCategoryDisplay();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, currentEnvironmentId, events]);

  const addEvent = useCallback((event: Omit<RecurringEvent, 'id' | 'occurrences'>): RecurringEvent => {
    const created: RecurringEvent = {
      ...event,
      id: Math.random().toString(36).substr(2, 9),
      occurrences: [],
      createdAt: event.createdAt || new Date().toISOString(),
    };
    setEvents(prev => [...prev, created]);
    return created;
  }, []);

  const updateEvent = useCallback((id: string, updates: Partial<Omit<RecurringEvent, 'id'>>) => {
    setEvents(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
  }, []);

  const removeEvent = useCallback((id: string) => {
    setEvents(prev => prev.filter(e => e.id !== id));
  }, []);

  const markOccurred = useCallback((id: string, amount?: number): RecurringOccurrence => {
    const occurrence: RecurringOccurrence = {
      id: Math.random().toString(36).substr(2, 9),
      date: new Date().toISOString().split('T')[0],
      amount: 0, // will be set below
    };

    setEvents(prev => prev.map(event => {
      if (event.id !== id) return event;
      const occ: RecurringOccurrence = {
        ...occurrence,
        amount: amount ?? event.amount,
      };
      return {
        ...event,
        nextDate: computeNextDate(event.nextDate, event.frequency),
        occurrences: [occ, ...event.occurrences],
      };
    }));

    return occurrence;
  }, []);

  const unmarkOccurrence = useCallback((eventId: string, occurrenceId: string) => {
    setEvents(prev => prev.map(event => {
      if (event.id !== eventId) return event;
      return { ...event, occurrences: event.occurrences.filter(o => o.id !== occurrenceId) };
    }));
  }, []);

  return (
    <RecurringEventsContext.Provider value={{ events, addEvent, updateEvent, removeEvent, markOccurred, unmarkOccurrence }}>
      {children}
    </RecurringEventsContext.Provider>
  );
}

export function useRecurringEvents() {
  const ctx = useContext(RecurringEventsContext);
  if (!ctx) throw new Error('useRecurringEvents must be used within RecurringEventsProvider');
  return ctx;
}

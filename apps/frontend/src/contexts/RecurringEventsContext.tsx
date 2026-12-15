import React, { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import type { Frequency } from './RulesContext';
import type { AutoReviewType } from './RulesContext';
import { useRules } from './RulesContext';
import { useEnvironment } from './EnvironmentContext';
import { useAuth } from './AuthContext';
import categoryService, { type Category } from '../api/categoryService';
import {
  createRecurringItem,
  deleteRecurringItem,
  linkTransactionToRecurring,
  listRecurringItems,
  unlinkTransactionFromRecurring,
  updateRecurringItem,
  type RecurringFrequencyUnit,
  type RecurringItem,
  type RecurringItemInput,
} from '../api/recurringService';

/** A payment of a recurring event: a real transaction linked to it. */
export interface RecurringOccurrence {
  /** The linked transaction's id. */
  id: string;
  date: string; // ISO YYYY-MM-DD
  amount: number;
  merchant?: string;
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
  type?: 'EXPENSE' | 'INCOME';
}

type NewRecurringEvent = Omit<RecurringEvent, 'id' | 'occurrences'>;

interface RecurringEventsContextType {
  events: RecurringEvent[];
  loading: boolean;
  addEvent: (event: NewRecurringEvent) => Promise<RecurringEvent>;
  updateEvent: (id: string, updates: Partial<Omit<RecurringEvent, 'id'>>) => Promise<void>;
  removeEvent: (id: string) => Promise<void>;
  /** Paid outside the app (no transaction to link): moves the next date one period on. */
  markOccurred: (id: string) => Promise<void>;
  /** Links a real transaction as this event's payment; the next date moves past it. */
  linkPayment: (eventId: string, transactionId: string) => Promise<void>;
  /** Unlinks a payment; the transaction itself is kept. */
  unmarkOccurrence: (eventId: string, occurrenceId: string) => Promise<void>;
}

const RecurringEventsContext = createContext<RecurringEventsContextType | undefined>(undefined);

/** Recurring events were once kept in this browser only, shared by every environment. */
const LEGACY_STORAGE_KEY = 'finance_recurring_events';
/** Set once those events were copied to the server, so they are copied only once. */
const MIGRATED_FLAG_KEY = 'finance_recurring_events_migrated';

const FREQUENCY_TO_SERVER: Record<Frequency, { unit: RecurringFrequencyUnit; interval: number }> = {
  weekly: { unit: 'WEEK', interval: 1 },
  'bi-weekly': { unit: 'WEEK', interval: 2 },
  monthly: { unit: 'MONTH', interval: 1 },
  annually: { unit: 'YEAR', interval: 1 },
  custom: { unit: 'MONTH', interval: 1 },
};

function frequencyFromServer(unit: RecurringFrequencyUnit, interval: number): Frequency {
  if (unit === 'WEEK' && interval === 1) return 'weekly';
  if (unit === 'WEEK' && interval === 2) return 'bi-weekly';
  if (unit === 'MONTH' && interval === 1) return 'monthly';
  if (unit === 'YEAR' && interval === 1) return 'annually';
  return 'custom';
}

function stepDate(isoDate: string, frequency: Frequency): string {
  const { unit, interval } = FREQUENCY_TO_SERVER[frequency];
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (unit === 'WEEK') date.setUTCDate(date.getUTCDate() + 7 * interval);
  if (unit === 'MONTH') date.setUTCMonth(date.getUTCMonth() + interval);
  if (unit === 'YEAR') date.setUTCFullYear(date.getUTCFullYear() + interval);
  return date.toISOString().slice(0, 10);
}

function toInput(event: NewRecurringEvent): RecurringItemInput {
  const { unit, interval } = FREQUENCY_TO_SERVER[event.frequency] ?? FREQUENCY_TO_SERVER.monthly;
  return {
    name: event.name,
    emoji: event.icon || null,
    type: event.type ?? 'EXPENSE',
    // Events made from a merchant rule match that merchant's transactions.
    merchantPattern: event.source === 'rule' ? event.name : null,
    categoryId: event.categoryId || null,
    amount: Math.abs(Number(event.amount) || 0),
    amountMode: event.amountMode === 'range' ? 'RANGE' : event.amountMode === 'any' ? 'ANY' : 'EXACT',
    frequencyUnit: unit,
    frequencyInterval: interval,
    nextDate: event.nextDate,
    autoReview: event.autoReviewType === 'always' ? 'ALWAYS' : event.autoReviewType === 'exact' ? 'EXACT' : 'NEVER',
    active: event.isActive,
    notes: event.notes || null,
  };
}

function flattenCategories(categories: Category[]): Category[] {
  return categories.flatMap((cat) => [cat, ...flattenCategories(cat.subcategories || [])]);
}

export function RecurringEventsProvider({ children }: { children: React.ReactNode }) {
  const { currentEnvironmentId } = useEnvironment();
  const { isAuthenticated } = useAuth();
  const { rules } = useRules();
  const [items, setItems] = useState<RecurringItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const loadRef = useRef(0);

  useEffect(() => {
    if (!isAuthenticated || !currentEnvironmentId) {
      setItems([]);
      return;
    }
    const request = ++loadRef.current;
    const envId = currentEnvironmentId;
    setLoading(true);

    const load = async () => {
      try {
        await migrateLegacyEvents(envId);
        const [serverItems, envCategories] = await Promise.all([
          listRecurringItems(envId),
          categoryService.listCategories(envId).catch(() => [] as Category[]),
        ]);
        if (request !== loadRef.current) return;
        setItems(serverItems);
        setCategories(flattenCategories(envCategories));
      } catch (error) {
        console.error('Failed to load recurring items:', error);
      } finally {
        if (request === loadRef.current) setLoading(false);
      }
    };
    void load();
  }, [isAuthenticated, currentEnvironmentId]);

  const events = useMemo<RecurringEvent[]>(() => {
    const byId = new Map(categories.map((cat) => [cat.id, cat]));
    return items.map((item) => {
      const category = item.categoryId ? byId.get(item.categoryId) : undefined;
      const rule = item.merchantPattern ? rules.find((r) => r.pattern === item.merchantPattern) : undefined;
      return {
        id: item.id,
        name: item.name,
        icon: item.emoji || '🔄',
        categoryId: item.categoryId ?? undefined,
        category: (category?.name ?? item.categoryName ?? 'Uncategorized').toUpperCase(),
        categoryEmoji: category?.emoji ?? item.categoryEmoji ?? '',
        categoryClass: category?.colorClass ?? '',
        amount: Number(item.amount),
        frequency: frequencyFromServer(item.frequencyUnit, item.frequencyInterval),
        nextDate: item.nextDate,
        createdAt: item.createdAt ?? undefined,
        source: item.merchantPattern ? 'rule' : 'manual',
        ruleId: rule?.id,
        amountMode: item.amountMode === 'RANGE' ? 'range' : item.amountMode === 'ANY' ? 'any' : 'exact',
        autoReviewType: item.autoReview === 'ALWAYS' ? 'always' : item.autoReview === 'EXACT' ? 'exact' : 'never',
        isActive: item.active,
        notes: item.notes ?? undefined,
        type: item.type,
        // Oldest first, as the screens expect.
        occurrences: item.payments
          .map((p) => ({ id: p.transactionId, date: p.date.slice(0, 10), amount: Number(p.amount), merchant: p.merchant ?? undefined }))
          .reverse(),
      };
    });
  }, [items, categories, rules]);

  const replaceItem = useCallback((item: RecurringItem) => {
    setItems((prev) => {
      const exists = prev.some((i) => i.id === item.id);
      const next = exists ? prev.map((i) => (i.id === item.id ? item : i)) : [...prev, item];
      return next.slice().sort((a, b) => a.nextDate.localeCompare(b.nextDate));
    });
  }, []);

  const requireEnv = useCallback(() => {
    if (!currentEnvironmentId) throw new Error('No environment selected');
    return currentEnvironmentId;
  }, [currentEnvironmentId]);

  const findEvent = useCallback((id: string) => events.find((e) => e.id === id), [events]);

  const addEvent = useCallback(async (event: NewRecurringEvent): Promise<RecurringEvent> => {
    const created = await createRecurringItem(requireEnv(), toInput(event));
    replaceItem(created);
    return { ...event, id: created.id, occurrences: [], createdAt: created.createdAt ?? undefined };
  }, [requireEnv, replaceItem]);

  const updateEvent = useCallback(async (id: string, updates: Partial<Omit<RecurringEvent, 'id'>>) => {
    const current = findEvent(id);
    if (!current) return;
    const updated = await updateRecurringItem(requireEnv(), id, toInput({ ...current, ...updates }));
    replaceItem(updated);
  }, [findEvent, requireEnv, replaceItem]);

  const removeEvent = useCallback(async (id: string) => {
    await deleteRecurringItem(requireEnv(), id);
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, [requireEnv]);

  const markOccurred = useCallback(async (id: string) => {
    const current = findEvent(id);
    if (!current) return;
    await updateEvent(id, { nextDate: stepDate(current.nextDate, current.frequency) });
  }, [findEvent, updateEvent]);

  const linkPayment = useCallback(async (eventId: string, transactionId: string) => {
    replaceItem(await linkTransactionToRecurring(requireEnv(), transactionId, eventId));
  }, [requireEnv, replaceItem]);

  const unmarkOccurrence = useCallback(async (_eventId: string, occurrenceId: string) => {
    replaceItem(await unlinkTransactionFromRecurring(requireEnv(), occurrenceId));
  }, [requireEnv, replaceItem]);

  return (
    <RecurringEventsContext.Provider value={{ events, loading, addEvent, updateEvent, removeEvent, markOccurred, linkPayment, unmarkOccurrence }}>
      {children}
    </RecurringEventsContext.Provider>
  );
}

/**
 * Copies the events this browser kept to the server, once, into the environment open now.
 * Old "marked paid" entries are not copied: they were not real transactions. The browser
 * copy is removed only when every event was saved, so a failure is retried next time.
 */
async function migrateLegacyEvents(environmentId: string): Promise<void> {
  if (localStorage.getItem(MIGRATED_FLAG_KEY)) return;
  const saved = localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!saved) {
    localStorage.setItem(MIGRATED_FLAG_KEY, environmentId);
    return;
  }
  let legacy: NewRecurringEvent[];
  try {
    const parsed: unknown = JSON.parse(saved);
    legacy = Array.isArray(parsed) ? (parsed as NewRecurringEvent[]) : [];
  } catch {
    legacy = [];
  }

  const existing = await listRecurringItems(environmentId);
  const taken = new Set(existing.map((i) => i.name.trim().toLowerCase()));
  for (const event of legacy) {
    if (!event?.name || !event.nextDate || taken.has(event.name.trim().toLowerCase())) continue;
    const input = toInput({ ...event, isActive: event.isActive !== false, frequency: event.frequency ?? 'monthly' });
    try {
      await createRecurringItem(environmentId, input);
    } catch {
      // A category from another environment is refused; keep the event without it.
      await createRecurringItem(environmentId, { ...input, categoryId: null });
    }
    taken.add(event.name.trim().toLowerCase());
  }
  localStorage.removeItem(LEGACY_STORAGE_KEY);
  localStorage.setItem(MIGRATED_FLAG_KEY, environmentId);
}

export function useRecurringEvents() {
  const ctx = useContext(RecurringEventsContext);
  if (!ctx) throw new Error('useRecurringEvents must be used within RecurringEventsProvider');
  return ctx;
}

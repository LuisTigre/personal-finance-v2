import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { Frequency } from './RulesContext';

export interface RecurringOccurrence {
  id: string;
  date: string; // ISO YYYY-MM-DD
  amount: number;
}

export interface RecurringEvent {
  id: string;
  name: string;
  icon: string;
  category: string;
  categoryEmoji: string;
  categoryClass: string;
  amount: number;
  frequency: Frequency;
  nextDate: string; // ISO YYYY-MM-DD
  source: 'rule' | 'manual';
  ruleId?: string;
  isActive: boolean;
  occurrences: RecurringOccurrence[];
  notes?: string;
}

interface RecurringEventsContextType {
  events: RecurringEvent[];
  addEvent: (event: Omit<RecurringEvent, 'id' | 'occurrences'>) => void;
  updateEvent: (id: string, updates: Partial<Omit<RecurringEvent, 'id'>>) => void;
  removeEvent: (id: string) => void;
  markOccurred: (id: string, amount?: number) => RecurringOccurrence;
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

  const addEvent = useCallback((event: Omit<RecurringEvent, 'id' | 'occurrences'>) => {
    setEvents(prev => [
      ...prev,
      { ...event, id: Math.random().toString(36).substr(2, 9), occurrences: [] },
    ]);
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

  return (
    <RecurringEventsContext.Provider value={{ events, addEvent, updateEvent, removeEvent, markOccurred }}>
      {children}
    </RecurringEventsContext.Provider>
  );
}

export function useRecurringEvents() {
  const ctx = useContext(RecurringEventsContext);
  if (!ctx) throw new Error('useRecurringEvents must be used within RecurringEventsProvider');
  return ctx;
}

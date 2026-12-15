/** The draft behind the recurring form, and turning it into an event to save. */
import type { AutoReviewType, Frequency } from '../../contexts/RulesContext';
import type { RecurringEvent } from '../../contexts/RecurringEventsContext';

export type AmountMode = 'range' | 'exact' | 'any';

export interface RecurringDraft {
  name: string;
  icon: string;
  amount: string;
  frequency: Frequency;
  nextDate: string;
  categoryId?: string;
  category: string;
  categoryEmoji: string;
  categoryClass: string;
  amountMode: AmountMode;
  autoReviewType: AutoReviewType;
  notes: string;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

export function draftFrom(event?: RecurringEvent): RecurringDraft {
  if (!event) {
    return {
      name: '', icon: '🔄', amount: '', frequency: 'monthly', nextDate: todayIso(),
      category: 'Uncategorized', categoryEmoji: '📋', categoryClass: '',
      amountMode: 'exact', autoReviewType: 'never', notes: '',
    };
  }
  return {
    name: event.name,
    icon: event.icon || '🔄',
    amount: String(event.amount ?? ''),
    frequency: event.frequency,
    nextDate: event.nextDate,
    categoryId: event.categoryId,
    category: event.category,
    categoryEmoji: event.categoryEmoji,
    categoryClass: event.categoryClass,
    amountMode: event.amountMode ?? 'exact',
    autoReviewType: event.autoReviewType ?? 'never',
    notes: event.notes ?? '',
  };
}

/** Checks the draft; returns an error to show, or the event to save. */
export function eventFrom(draft: RecurringDraft, initial?: RecurringEvent):
  { error: string } | { event: Omit<RecurringEvent, 'id' | 'occurrences'> } {
  const amount = Number(draft.amount.replace(/\s/g, '').replace(',', '.'));
  if (!draft.name.trim()) return { error: 'Enter a name.' };
  if (!Number.isFinite(amount) || amount <= 0) return { error: 'Enter an amount above 0.' };
  if (!draft.nextDate) return { error: 'Pick the next date.' };
  return {
    event: {
      name: draft.name.trim(),
      icon: draft.icon,
      amount,
      frequency: draft.frequency,
      nextDate: draft.nextDate,
      categoryId: draft.categoryId,
      category: draft.category,
      categoryEmoji: draft.categoryEmoji,
      categoryClass: draft.categoryClass,
      amountMode: draft.amountMode,
      autoReviewType: draft.autoReviewType,
      notes: draft.notes.trim() || undefined,
      source: initial?.source ?? 'manual',
      ruleId: initial?.ruleId,
      isActive: initial?.isActive ?? true,
      type: initial?.type,
    },
  };
}


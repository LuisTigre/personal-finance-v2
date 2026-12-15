import api from './client';
import type { ApiTransactionType } from './transactionService';

export type RecurringFrequencyUnit = 'WEEK' | 'MONTH' | 'YEAR';
export type RecurringAmountMode = 'EXACT' | 'RANGE' | 'ANY';
export type RecurringAutoReview = 'NEVER' | 'EXACT' | 'ALWAYS';

/** A real transaction linked to the recurring item it pays. */
export interface RecurringPayment {
  transactionId: string;
  date: string;
  amount: number;
  merchant?: string | null;
}

/** A recurring bill, subscription or income of an environment, kept on the server. */
export interface RecurringItem {
  id: string;
  name: string;
  emoji?: string | null;
  type: Exclude<ApiTransactionType, 'TRANSFER'>;
  merchantPattern?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  categoryEmoji?: string | null;
  accountId?: string | null;
  accountName?: string | null;
  amount: number;
  amountMode: RecurringAmountMode;
  amountMin?: number | null;
  amountMax?: number | null;
  currency: string;
  frequencyUnit: RecurringFrequencyUnit;
  frequencyInterval: number;
  nextDate: string;
  autoReview: RecurringAutoReview;
  active: boolean;
  notes?: string | null;
  source: 'MANUAL' | 'DETECTED';
  createdAt?: string | null;
  /** Linked payments of the last 13 months, newest first. */
  payments: RecurringPayment[];
}

export interface RecurringItemInput {
  name: string;
  emoji?: string | null;
  type?: 'EXPENSE' | 'INCOME';
  merchantPattern?: string | null;
  categoryId?: string | null;
  accountId?: string | null;
  amount: number;
  amountMode?: RecurringAmountMode;
  amountMin?: number | null;
  amountMax?: number | null;
  currency?: string | null;
  frequencyUnit?: RecurringFrequencyUnit;
  frequencyInterval?: number;
  nextDate: string;
  autoReview?: RecurringAutoReview;
  active?: boolean;
  notes?: string | null;
}

const base = (environmentId: string) => `/api/v1/environments/${environmentId}/recurring-items`;

export async function listRecurringItems(environmentId: string): Promise<RecurringItem[]> {
  const response = await api.get<RecurringItem[]>(base(environmentId));
  return response.data;
}

export async function createRecurringItem(environmentId: string, input: RecurringItemInput): Promise<RecurringItem> {
  const response = await api.post<RecurringItem>(base(environmentId), input);
  return response.data;
}

export async function updateRecurringItem(environmentId: string, id: string, input: RecurringItemInput): Promise<RecurringItem> {
  const response = await api.put<RecurringItem>(`${base(environmentId)}/${id}`, input);
  return response.data;
}

/** Its transactions are kept, without the link. */
export async function deleteRecurringItem(environmentId: string, id: string): Promise<void> {
  await api.delete(`${base(environmentId)}/${id}`);
}

/** Links a transaction to the item it pays; the item's next date moves past it. */
export async function linkTransactionToRecurring(
  environmentId: string,
  transactionId: string,
  recurringItemId: string,
): Promise<RecurringItem> {
  const response = await api.put<RecurringItem>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/recurring`,
    { recurringItemId },
  );
  return response.data;
}

export async function unlinkTransactionFromRecurring(environmentId: string, transactionId: string): Promise<RecurringItem> {
  const response = await api.delete<RecurringItem>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/recurring`,
  );
  return response.data;
}

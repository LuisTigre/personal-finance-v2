import type { CreateTransactionPayload } from '../api/transactionService';

const STORAGE_KEY = 'pf:pending-transaction-registry';

export type PendingTransactionEntry = {
  id: string;
  environmentId: string;
  payload: CreateTransactionPayload;
};

function readAll(): PendingTransactionEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PendingTransactionEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(entries: PendingTransactionEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

export function listPendingTransactions(environmentId: string): PendingTransactionEntry[] {
  return readAll().filter((entry) => entry.environmentId === environmentId);
}

export function enqueuePendingTransaction(environmentId: string, payload: CreateTransactionPayload) {
  const entries = readAll();
  entries.push({
    id: crypto.randomUUID(),
    environmentId,
    payload,
  });
  writeAll(entries);
}

export function removePendingTransaction(id: string) {
  writeAll(readAll().filter((entry) => entry.id !== id));
}

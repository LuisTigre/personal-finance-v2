import type { AccountRecord } from '../types/accounts';

/** Which debts the Debts section shows: all, one debt type (its id), or those without a type. */
export type DebtFilter = 'all' | 'none' | string;

export function matchesDebtFilter(account: AccountRecord, filter: DebtFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'none') return !account.debtTypeId;
  return account.debtTypeId === filter;
}

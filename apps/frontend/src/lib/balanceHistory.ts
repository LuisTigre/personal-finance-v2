/**
 * Day-by-day balance history for the Accounts net worth chart, built the way
 * finance apps (Copilot, Monarch) build theirs:
 *
 * - The starting point is each account's real balance today, as stored in the
 *   database. Going back in time, every transaction after a day is undone:
 *   balance at the end of day D = balance today − effect of transactions after D.
 * - An account only counts from the day it exists: its registration day, or its
 *   first transaction if that is earlier. Before that it adds nothing, so adding
 *   an account shows as a step on that day, not as money that was always there.
 * - Assets = sum of the balances of normal accounts. Debt = what is owed on credit
 *   cards and debts (their balances are negative), shown as a positive amount.
 * - The time axis is even: one point per day (or per few days on long ranges),
 *   so a month always has the same width, with or without transactions.
 */
import type { ApiTransactionResponse } from '../api/transactionService';
import type { AccountRange } from '../types/accounts';

export interface HistoryAccount {
  id: string;
  balance: number;
  createdAt?: string;
  accountCategory: string;
}

export interface BalanceHistory {
  /** Local day keys (YYYY-MM-DD), oldest first, today last. */
  days: string[];
  /** Per account: balance at the end of each day; null before the account existed. */
  byAccount: Map<string, (number | null)[]>;
  assets: number[];
  debt: number[];
}

/** Most points drawn on one chart; longer ranges are sampled every few days. */
const MAX_POINTS = 400;

export function isDebtCategory(category: string): boolean {
  return category === 'CREDIT_CARDS' || category === 'LOANS';
}

/** Local calendar day of a date, as YYYY-MM-DD. */
export function dayKey(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** How a transaction changes one account's balance (0 when it does not touch it). */
export function accountEffect(tx: ApiTransactionResponse, accountId: string): number {
  const amount = Math.abs(Number(tx.amount) || 0);
  if (tx.type === 'TRANSFER') {
    if (tx.fromAccountId === accountId) return -amount;
    if (tx.toAccountId === accountId) return amount;
    return 0;
  }
  if (tx.accountId !== accountId) return 0;
  return tx.type === 'INCOME' ? amount : -amount;
}

/** First day of a range, at local midnight; null for ALL (starts at the oldest data). */
export function rangeStart(range: AccountRange, now: Date): Date | null {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (range) {
    case '1W': start.setDate(start.getDate() - 6); return start;
    case '1M': start.setMonth(start.getMonth() - 1); return start;
    case '3M': start.setMonth(start.getMonth() - 3); return start;
    case 'YTD': return new Date(now.getFullYear(), 0, 1);
    case '1Y': start.setFullYear(start.getFullYear() - 1); return start;
    default: return null;
  }
}

function dayAxis(from: Date, to: Date): string[] {
  const first = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const last = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  const all: string[] = [];
  for (const cursor = new Date(first); cursor <= last; cursor.setDate(cursor.getDate() + 1)) {
    all.push(dayKey(cursor));
  }
  if (all.length <= MAX_POINTS) return all;
  // Long ranges: every few days, always ending on today.
  const step = Math.ceil(all.length / MAX_POINTS);
  const sampled: string[] = [];
  for (let index = all.length - 1; index >= 0; index -= step) sampled.unshift(all[index]);
  return sampled;
}

export function buildBalanceHistory(
  accounts: HistoryAccount[],
  transactions: ApiTransactionResponse[],
  range: AccountRange,
  now: Date = new Date(),
): BalanceHistory {
  // Receipt lines repeat their parent's amount: only parents move balances.
  const parents = transactions.filter((tx) => !tx.parentId);
  const today = dayKey(now);

  // Per account: net effect per day, and the day it starts to exist.
  const effectsByAccount = new Map<string, Map<string, number>>();
  const startByAccount = new Map<string, string>();
  accounts.forEach((account) => {
    const effects = new Map<string, number>();
    let firstDay = account.createdAt ? dayKey(account.createdAt) : today;
    parents.forEach((tx) => {
      const effect = accountEffect(tx, account.id);
      if (!effect) return;
      const day = dayKey(tx.transactionDate);
      effects.set(day, (effects.get(day) || 0) + effect);
      if (day < firstDay) firstDay = day;
    });
    effectsByAccount.set(account.id, effects);
    startByAccount.set(account.id, firstDay);
  });

  const start = rangeStart(range, now);
  const oldest = Array.from(startByAccount.values()).reduce((min, day) => (day < min ? day : min), today);
  const days = dayAxis(start ?? new Date(`${oldest}T00:00:00`), now);

  const byAccount = new Map<string, (number | null)[]>();
  accounts.forEach((account) => {
    const effects = effectsByAccount.get(account.id) ?? new Map<string, number>();
    const firstDay = startByAccount.get(account.id) ?? today;
    // Effects sorted newest first, to undo them walking back from today.
    const ordered = Array.from(effects.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
    let balance = Number(account.balance) || 0;
    let next = 0;
    const series: (number | null)[] = new Array(days.length).fill(null);
    for (let index = days.length - 1; index >= 0; index -= 1) {
      const day = days[index];
      // Undo everything dated after this day (including anything dated in the future).
      while (next < ordered.length && ordered[next][0] > day) {
        balance -= ordered[next][1];
        next += 1;
      }
      series[index] = day < firstDay ? null : Math.round(balance * 100) / 100;
    }
    byAccount.set(account.id, series);
  });

  const assets = days.map((_, index) =>
    accounts
      .filter((account) => !isDebtCategory(account.accountCategory))
      .reduce((sum, account) => sum + (byAccount.get(account.id)?.[index] ?? 0), 0),
  );
  const debt = days.map((_, index) => {
    const owed = accounts
      .filter((account) => isDebtCategory(account.accountCategory))
      .reduce((sum, account) => sum + (byAccount.get(account.id)?.[index] ?? 0), 0);
    return Math.abs(Math.min(0, owed));
  });

  return { days, byAccount, assets, debt };
}

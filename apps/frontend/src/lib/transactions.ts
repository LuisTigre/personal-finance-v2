import type {
  ApiTransactionResponse,
  ListTransactionsResponse,
  TransactionTotalsResponse,
} from '../api/transactionService';
import type { Transaction, TransactionGroup } from '../data/transactions';
import { formatMoney, formatMoneyParts } from './currency';

const CATEGORY_CLASS_BY_KEY: Array<{ match: RegExp; className: string }> = [
  { match: /food|restaurant|dining|grocer|bakery|snack|beverage|drink/i, className: 'bg-cat-food/15 text-cat-food' },
  { match: /donation|charity|church|tithe/i, className: 'bg-cat-donations/15 text-cat-donations' },
  { match: /gas|fuel|toll|\bauto\b|\bcar\b|\bvehicle\b|transport|commut/i, className: 'bg-cat-gas/15 text-cat-gas' },
  { match: /travel|hotel|flight|vacation|date|trip/i, className: 'bg-cat-travel/15 text-cat-travel' },
  { match: /coffee|cafe/i, className: 'bg-cat-coffee/15 text-cat-coffee' },
  { match: /personal care|hygiene|beauty|cosmetic|grooming|haircut|toiletries/i, className: 'bg-cat-health/15 text-cat-health' },
  { match: /health|medical|insurance|pharmacy|doctor|dental|fitness|gym/i, className: 'bg-cat-health/15 text-cat-health' },
  { match: /clothing|apparel|electronics|shop|shopping|retail|household|home/i, className: 'bg-cat-shops/15 text-cat-shops' },
  { match: /subscription|entertainment|stream|movie|music|gaming/i, className: 'bg-cat-subs/15 text-cat-subs' },
];

const CATEGORY_EMOJI_BY_KEY: Array<{ match: RegExp; emoji: string }> = [
  { match: /food|restaurant|dining|grocer|bakery|snack/i, emoji: '🍔' },
  { match: /beverage|drink/i, emoji: '🥤' },
  { match: /donation|charity|church|tithe/i, emoji: '🤝' },
  { match: /gas|fuel|toll/i, emoji: '⛽' },
  { match: /\bauto\b|\bcar\b|\bvehicle\b|transport|commut/i, emoji: '🚗' },
  { match: /travel|hotel|flight|vacation|trip/i, emoji: '✈️' },
  { match: /coffee|cafe/i, emoji: '☕' },
  { match: /pharmacy/i, emoji: '💊' },
  { match: /personal care|hygiene|beauty|cosmetic|grooming|haircut|toiletries/i, emoji: '🧴' },
  { match: /fitness|gym/i, emoji: '🏋️' },
  { match: /health|medical|doctor|dental/i, emoji: '🏥' },
  { match: /insurance/i, emoji: '🛡️' },
  { match: /clothing|apparel/i, emoji: '👕' },
  { match: /electronics/i, emoji: '💻' },
  { match: /shop|shopping|retail/i, emoji: '🛍️' },
  { match: /household|home/i, emoji: '🏠' },
  { match: /subscription|stream/i, emoji: '📺' },
  { match: /entertainment|movie/i, emoji: '🎬' },
  { match: /music/i, emoji: '🎵' },
  { match: /gaming/i, emoji: '🎮' },
  { match: /education|school/i, emoji: '📚' },
  { match: /income|salary|wage/i, emoji: '💰' },
  { match: /transfer/i, emoji: '🔄' },
  { match: /date/i, emoji: '📅' },
];

export function resolveCategoryEmoji(category: string): string {
  if (!category) return '';
  const match = CATEGORY_EMOJI_BY_KEY.find((entry) => entry.match.test(category));
  return match?.emoji || '🏷️';
}

export interface TransactionsViewData {
  groups: TransactionGroup[];
  totals: TransactionTotalsResponse;
}

export function buildTransactionsView(response: ListTransactionsResponse, fallbackCurrency = 'PLN'): TransactionsViewData {
  const items = response.items.map(tx => mapApiTransactionToTransaction(tx, fallbackCurrency));

  return {
    groups: groupTransactions(items),
    totals: response.totals,
  };
}

export function mapApiTransactionToTransaction(tx: ApiTransactionResponse, fallbackCurrency = 'PLN'): Transaction {
  const amountValue = Math.abs(Number(tx.amount) || 0);
  const transactionDate = tx.transactionDate;
  const merchant = buildMerchantLabel(tx);
  const account = buildAccountLabel(tx);
  const category = ((tx.categoryName || '').toUpperCase() || (tx.type === 'TRANSFER' ? 'TRANSFER' : ''));
  const categoryEmoji = tx.categoryEmoji || (tx.type === 'TRANSFER' ? '🔄' : resolveCategoryEmoji(category));

  return {
    id: tx.id,
    parentId: tx.parentId || undefined,
    merchant,
    merchantAcronym: tx.merchantAcronym?.trim() || undefined,
    merchantLogoUrl: tx.merchantLogoUrl?.trim() || undefined,
    merchantPrimaryColor: tx.merchantPrimaryColor?.trim() || undefined,
    merchantSecondaryColor: tx.merchantSecondaryColor?.trim() || undefined,
    merchantRaw: tx.merchantRaw?.trim() || undefined,
    storeId: tx.storeId || undefined,
    merchantVerified: Boolean(tx.merchantVerified),
    account,
    category,
    categoryEmoji,
    categoryClass: resolveCategoryClass(category),
    amount: formatCurrency(amountValue, tx.currency || fallbackCurrency),
    amountValue,
    currency: tx.currency || fallbackCurrency,
    date: formatTransactionDate(transactionDate),
    dateKey: getDateKey(transactionDate),
    dateLabel: formatDateGroupLabel(transactionDate),
    transactionDate,
    createdAt: tx.createdAt || undefined,
    income: tx.type === 'INCOME',
    type: tx.type,
    isReviewed: Boolean(tx.isReviewed),
    isRecurring: false,
    status: tx.status,
    tagIds: tx.tagIds || [],
    description: tx.description || '',
    categoryId: tx.categoryId || undefined,
    accountId: tx.accountId || undefined,
    fromAccountId: tx.fromAccountId || undefined,
    toAccountId: tx.toAccountId || undefined,
    fromAccountName: tx.fromAccountName || undefined,
    toAccountName: tx.toAccountName || undefined,
    fromAccountProvider: tx.fromAccountProvider || undefined,
    toAccountProvider: tx.toAccountProvider || undefined,
    accountProvider: buildAccountProvider(tx),
    isItemized: tx.itemized,
    itemCount: tx.itemCount,
  };
}

/** When the transaction was saved. Missing values sort as unknown. */
export function registrationTime(tx: Transaction): number {
  const value = new Date(tx.createdAt || '').getTime();
  return Number.isNaN(value) ? 0 : value;
}

export function groupTransactions(items: Transaction[]): TransactionGroup[] {
  const sorted = [...items].sort((left, right) => {
    const leftTime = new Date(left.transactionDate || left.date).getTime();
    const rightTime = new Date(right.transactionDate || right.date).getTime();
    return rightTime - leftTime;
  });

  const groups = new Map<string, TransactionGroup>();

  sorted.forEach((item) => {
    const dateKey = item.dateKey || getDateKey(item.transactionDate || item.date);
    const dateLabel = item.dateLabel || formatDateGroupLabel(item.transactionDate || item.date);
    const existing = groups.get(dateKey);

    if (existing) {
      existing.items.push({ ...item, dateKey, dateLabel });
      return;
    }

    groups.set(dateKey, {
      dateLabel,
      items: [{ ...item, dateKey, dateLabel }],
    });
  });

  return Array.from(groups.values());
}

export function formatCurrency(amount: number, currency: string): string {
  return formatMoney(amount, currency, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Splits a formatted currency value into its symbol/code and numeric parts. */
export function splitCurrencyParts(
  amount: number,
  currency: string,
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number },
): { symbol: string; number: string } {
  const parts = formatMoneyParts(amount, currency, {
    minimumFractionDigits: options?.minimumFractionDigits ?? 2,
    maximumFractionDigits: options?.maximumFractionDigits ?? 2,
  });

  const symbol = parts.filter((p) => p.type === 'currency' || p.type === 'literal').map((p) => p.value).join('').trim();
  const number = parts.filter((p) => p.type !== 'currency').map((p) => p.value).join('').trim();
  return { symbol, number };
}

export function getNumericAmount(tx: Transaction): number {
  if (typeof tx.amountValue === 'number') {
    return tx.amountValue;
  }

  // Fallback parsing: remove everything except digits, dots, and commas.
  // Then replace comma with dot for parseFloat.
  const cleaned = tx.amount.replace(/[^0-9.,-]/g, '').replace(',', '.');
  return parseFloat(cleaned) || 0;
}

function buildMerchantLabel(tx: ApiTransactionResponse): string {
  const merchant = tx.merchant?.trim();
  if (merchant) {
    return merchant;
  }

  const description = tx.description?.trim();
  if (description) {
    return description;
  }

  if (tx.type === 'TRANSFER') {
    return 'Transfer';
  }

  return 'Unnamed transaction';
}

function buildAccountLabel(tx: ApiTransactionResponse): string {
  if (tx.accountName) {
    return tx.accountName;
  }

  if (tx.type === 'TRANSFER') {
    const parts = [tx.fromAccountName, tx.toAccountName].filter(Boolean);
    return parts.join(' -> ');
  }

  return tx.fromAccountName || tx.toAccountName || '';
}

function buildAccountProvider(tx: ApiTransactionResponse): string | undefined {
  if (tx.accountProvider) {
    return tx.accountProvider;
  }

  if (tx.type === 'TRANSFER') {
    return tx.fromAccountProvider || tx.toAccountProvider || undefined;
  }

  return tx.fromAccountProvider || tx.toAccountProvider || undefined;
}

export function resolveCategoryClass(category: string): string {
  if (!category) {
    return '';
  }

  const match = CATEGORY_CLASS_BY_KEY.find((entry) => entry.match.test(category));
  return match?.className || 'bg-white/[0.05] text-white/80';
}

function formatTransactionDate(value: string): string {
  const date = new Date(value);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function getDateKey(value: string): string {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateGroupLabel(value: string): string {
  const date = stripTime(new Date(value));
  const today = stripTime(new Date());
  const diffDays = Math.round((today.getTime() - date.getTime()) / 86400000);

  if (diffDays === 0) {
    return 'TODAY';
  }

  if (diffDays === 1) {
    return 'YESTERDAY';
  }

  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
  })
    .format(date)
    .toUpperCase();
}

/**
 * Mobile subtitle limit. "Erste Checking Account" is cut after "Checking"
 * and before "Account" — 14 characters — and every account uses that length.
 */
export function shortenAccountLabel(account: string | undefined | null, limit = 14): string {
  const name = account?.trim() ?? '';
  if (name.length <= limit) return name;
  return `${name.slice(0, limit)}...`;
}

function stripTime(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** True when a transaction should show the two banks instead of a merchant. */
export function isAccountTransfer(tx: { type?: string; fromAccountName?: string; toAccountName?: string }): boolean {
  return tx.type === 'TRANSFER' && Boolean(tx.fromAccountName && tx.toAccountName);
}

/**
 * A "Balance adjustment": the user typed the account's real balance and the app
 * saved the difference as a transfer with only one side (money left or arrived).
 * Like a transfer it is never spending or income.
 */
export function isBalanceAdjustment(tx: { type?: string; fromAccountName?: string | null; toAccountName?: string | null }): boolean {
  return tx.type === 'TRANSFER' && Boolean(tx.fromAccountName) !== Boolean(tx.toAccountName);
}

/**
 * A transaction linked to a debt: stored as a transfer that keeps its bank account on
 * one side and the debt on the other. 'pay' — money left the bank to pay the debt back;
 * 'borrow' — money arrived and the debt grew. Neither counts as spending or income.
 */
export function debtLink(tx: { type?: string; accountId?: string; fromAccountId?: string; toAccountId?: string; fromAccountName?: string; toAccountName?: string }):
  { side: 'pay' | 'borrow'; debtId: string; debtName?: string } | null {
  if (tx.type !== 'TRANSFER' || !tx.accountId || !tx.fromAccountId || !tx.toAccountId) return null;
  if (tx.accountId === tx.fromAccountId) return { side: 'pay', debtId: tx.toAccountId, debtName: tx.toAccountName };
  if (tx.accountId === tx.toAccountId) return { side: 'borrow', debtId: tx.fromAccountId, debtName: tx.fromAccountName };
  return null;
}

/**
 * Which debt link a transaction can take: an expense can pay a debt back, an income can be
 * money borrowed. A receipt with items can't (its lines are spending).
 */
export function debtSideOf(tx: { type?: string; accountId?: string; isItemized?: boolean; itemCount?: number; recurringOccurrenceId?: string; fromAccountId?: string; toAccountId?: string; fromAccountName?: string; toAccountName?: string }): 'pay' | 'borrow' | undefined {
  const linked = debtLink(tx);
  if (linked) return linked.side;
  if (!tx.accountId || tx.recurringOccurrenceId || (tx.isItemized && (tx.itemCount ?? 0) > 0)) return undefined;
  if (tx.type === 'EXPENSE') return 'pay';
  if (tx.type === 'INCOME') return 'borrow';
  return undefined;
}

/**
 * The detail sheet's transfer and debt fields. A transaction linked to a debt keeps its
 * merchant (it is still that payment), so it is not shown as a transfer between banks.
 */
export function debtDetailFields(tx: {
  type?: string; accountId?: string; isItemized?: boolean; itemCount?: number; recurringOccurrenceId?: string;
  fromAccountId?: string; toAccountId?: string; fromAccountName?: string; toAccountName?: string;
  fromAccountProvider?: string; toAccountProvider?: string;
}) {
  const linked = debtLink(tx);
  return {
    transfer: !linked && isAccountTransfer(tx)
      ? { fromName: tx.fromAccountName, fromProvider: tx.fromAccountProvider, toName: tx.toAccountName, toProvider: tx.toAccountProvider }
      : undefined,
    debtSide: debtSideOf(tx),
    debt: linked ? { id: linked.debtId, name: linked.debtName } : undefined,
  };
}

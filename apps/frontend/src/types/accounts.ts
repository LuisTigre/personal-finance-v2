export interface AccountRecord {
  id: string;
  name: string;
  maskedNumber?: string;
  connectionAge: string;
  balance: number;
  limit?: number;
  changePercent: number;
  /** Balance change since the first day of the chosen range, in the account's currency. */
  changeAmount?: number;
  trend: 'up' | 'down';
  sparklinePath: string;
  icon: string;
  category: 'Credit cards' | 'Depository' | 'Investments' | 'Debts' | 'Owed to me';
  detailChartPath: string;
  accountType: 'CHECKING' | 'SAVINGS' | 'CREDIT_CARD' | 'INVESTMENT' | 'LOAN' | 'RECEIVABLE';
  accountCategory: 'DEPOSITORY' | 'CREDIT_CARDS' | 'INVESTMENTS' | 'LOANS' | 'RECEIVABLES';
  currency: string;
  provider?: string;
  bankId?: string;
  createdAt?: string;
  /** For a debt: the planned monthly payment, when there is a plan. */
  monthlyPayment?: number;
  /** For a debt: its debt type (Personal, Mortgage, ...), when it has one. */
  debtTypeId?: string;
  debtTypeName?: string;
  debtTypeEmoji?: string;
}

export interface AccountTransaction {
  id: string;
  date: string;
  transactionDate: string;
  createdAt?: string;
  merchant: string;
  amount: number;
  category: string;
  categoryEmoji: string;
  income: boolean;
  accountId?: string;
  type?: 'EXPENSE' | 'INCOME' | 'TRANSFER';
  count?: number;
}

export type AccountRange = '1W' | '1M' | '3M' | 'YTD' | '1Y' | 'ALL';

export interface AccountSummaryData {
  /** Local days (YYYY-MM-DD) of the chart, oldest first, today last. */
  days: string[];
  /** Assets at the end of each day. */
  assetsSeries: number[];
  /** Amount owed at the end of each day (positive). */
  debtSeries: number[];
  assets: number;
  /** Change since the first day of the range. */
  assetsDelta: number;
  debt: number;
  debtDelta: number;
}

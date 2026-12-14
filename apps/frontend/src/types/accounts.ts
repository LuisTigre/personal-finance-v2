export interface AccountRecord {
  id: string;
  name: string;
  maskedNumber?: string;
  connectionAge: string;
  balance: number;
  limit?: number;
  changePercent: number;
  trend: 'up' | 'down';
  sparklinePath: string;
  icon: string;
  category: 'Credit cards' | 'Depository' | 'Investments' | 'Debts';
  detailChartPath: string;
  accountType: 'CHECKING' | 'SAVINGS' | 'CREDIT_CARD' | 'INVESTMENT' | 'LOAN';
  accountCategory: 'DEPOSITORY' | 'CREDIT_CARDS' | 'INVESTMENTS' | 'LOANS';
  currency: string;
  provider?: string;
  bankId?: string;
  createdAt?: string;
  /** For a debt: the planned monthly payment, when there is a plan. */
  monthlyPayment?: number;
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
  totalNetWorth: number;
  netWorthChange: number;
  netWorthTrend: 'up' | 'down';
  netWorthPath: string;
  assets: number;
  assetsChange: number;
  assetsTrend: 'up' | 'down';
  debt: number;
  debtChange: number;
  debtTrend: 'up' | 'down';
  debtPath: string;
}

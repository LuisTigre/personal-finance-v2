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
  category: 'Credit cards' | 'Depository' | 'Investments';
  detailChartPath: string;
  accountType: 'CHECKING' | 'SAVINGS' | 'CREDIT_CARD' | 'INVESTMENT';
  accountCategory: 'DEPOSITORY' | 'CREDIT_CARDS' | 'INVESTMENTS';
  currency: string;
  provider?: string;
}

export interface AccountTransaction {
  id: string;
  date: string;
  merchant: string;
  amount: number;
  category: string;
  categoryEmoji: string;
  count?: number;
}

export interface AccountSummaryData {
  totalNetWorth: number;
  netWorthChange: number;
  netWorthTrend: 'up' | 'down';
  netWorthPath: string;
  assets: number;
  assetsChange: number;
  debt: number;
  debtChange: number;
  debtPath: string;
}

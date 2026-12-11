import api from './client';
import type { AccountRecord } from '../types/accounts';

export interface AccountResponse {
  id: string;
  name: string;
  currency: string;
  balance: number;
  provider?: string;
  bankId?: string;
  maskedNumber?: string;
  accountType: 'CHECKING' | 'SAVINGS' | 'CREDIT_CARD' | 'INVESTMENT';
  category: 'DEPOSITORY' | 'CREDIT_CARDS' | 'INVESTMENTS';
  createdAt: string;
}

// Map account type to icon
function getIconForAccountType(accountType: string): string {
  switch (accountType) {
    case 'CREDIT_CARD':
      return 'credit_card';
    case 'CHECKING':
      return 'account_balance';
    case 'SAVINGS':
      return 'savings';
    case 'INVESTMENT':
      return 'trending_up';
    default:
      return 'payments';
  }
}

// Map category to AccountRecord category
function mapCategory(category: string): 'Credit cards' | 'Depository' | 'Investments' {
  switch (category) {
    case 'CREDIT_CARDS':
      return 'Credit cards';
    case 'DEPOSITORY':
      return 'Depository';
    case 'INVESTMENTS':
      return 'Investments';
    default:
      return 'Depository';
  }
}

// Convert API response to AccountRecord with placeholder graphs
function toAccountRecord(account: AccountResponse): AccountRecord {
  return {
    id: account.id,
    name: account.name,
    maskedNumber: account.maskedNumber || undefined,
    connectionAge: account.provider ? `Connected via ${account.provider}` : 'Manual account',
    balance: account.balance,
    limit: account.accountType === 'CREDIT_CARD' ? 15000 : undefined,
    changePercent: 0,
    trend: 'up',
    sparklinePath: 'M0 20 L100 20',
    detailChartPath: 'M 0 50 L 1000 50',
    icon: getIconForAccountType(account.accountType),
    category: mapCategory(account.category),
    accountType: account.accountType,
    accountCategory: account.category,
    currency: account.currency,
    provider: account.provider,
    bankId: account.bankId,
    createdAt: account.createdAt,
  };
}

export async function fetchAccounts(environmentId: string): Promise<AccountRecord[]> {
  try {
    const response = await api.get<AccountResponse[]>(
      `/api/v1/environments/${environmentId}/accounts`
    );
    return response.data.map(toAccountRecord);
  } catch (error) {
    console.error('Failed to fetch accounts:', error);
    throw error;
  }
}

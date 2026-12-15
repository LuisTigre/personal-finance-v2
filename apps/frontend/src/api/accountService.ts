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
  accountType: 'CHECKING' | 'SAVINGS' | 'CREDIT_CARD' | 'INVESTMENT' | 'LOAN' | 'RECEIVABLE';
  category: 'DEPOSITORY' | 'CREDIT_CARDS' | 'INVESTMENTS' | 'LOANS' | 'RECEIVABLES';
  createdAt: string;
  monthlyPayment?: number | null;
  debtTypeId?: string | null;
  debtTypeName?: string | null;
  debtTypeEmoji?: string | null;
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
    case 'LOAN':
      return 'handshake';
    case 'RECEIVABLE':
      return 'volunteer_activism';
    default:
      return 'payments';
  }
}

// Map category to AccountRecord category
function mapCategory(category: string): AccountRecord['category'] {
  switch (category) {
    case 'RECEIVABLES':
      return 'Owed to me';
    case 'LOANS':
      return 'Debts';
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
    monthlyPayment: account.monthlyPayment != null ? Number(account.monthlyPayment) : undefined,
    debtTypeId: account.debtTypeId ?? undefined,
    debtTypeName: account.debtTypeName ?? undefined,
    debtTypeEmoji: account.debtTypeEmoji ?? undefined,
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

/** Credit cards and debts to people or loans: their (negative) balance is money owed. */
export function isDebtAccount(account: { accountCategory: string }): boolean {
  return account.accountCategory === 'CREDIT_CARDS' || account.accountCategory === 'LOANS';
}

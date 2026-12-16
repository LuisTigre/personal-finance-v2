import type { AccountRecord } from '../types/accounts';

/**
 * An account money really sits in: a bank, a card, savings, investments (later
 * also a wallet of cash). A transaction is always recorded on one of these.
 * Debts and money owed to you are never where money is paid from or into: a
 * payment goes through a real account first and is then linked to the person
 * ("Money between people?"), so they are left out of account choices.
 */
export function isMoneyAccount(account: Pick<AccountRecord, 'accountType'>): boolean {
  return account.accountType !== 'LOAN' && account.accountType !== 'RECEIVABLE';
}

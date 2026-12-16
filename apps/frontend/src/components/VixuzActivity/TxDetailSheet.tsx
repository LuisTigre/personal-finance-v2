/**
 * The transaction detail sheet of /transactions-v2, for any page: given a
 * transaction id it shows the same sheet (tags, goal, category, account,
 * merchant, notes) and saves edits the same way. Used on top of another sheet,
 * e.g. a transaction opened from a goal's or a category's sheet.
 *
 * The data is read live from the transactions list, so an edit shows at once
 * here and in the sheet underneath (a goal's total, a category's list).
 */
import { createPortal } from 'react-dom';
import { useTransactions } from '../../contexts/TransactionsContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { linkTransactionToDebt, unlinkTransactionFromDebt, updateTransactionAccount, updateTransactionDetails } from '../../api/transactionService';
import { updateTransactionDescription } from '../../api/transactionService-extras';
import { formatMoney } from '../../lib/currency';
import type { Transaction } from '../../data/transactions';
import { debtDetailFields, debtLink, mapApiTransactionToTransaction } from '../../lib/transactions';
import DetailSheet, { type DetailData, type DetailEditors } from './DetailSheet';
import { dateLong, txName } from './format';
import { sheetZ } from '../Shared/sheetStack';
import './activity.css';

function toDetail(tx: Transaction, all: Transaction[], fallbackCurrency: string): DetailData {
  const title = txName(tx);
  const currency = tx.currency || fallbackCurrency;
  const lower = title.toLowerCase();
  return {
    key: `tx:${tx.id}`,
    kind: 'tx',
    title,
    meta: [tx.description && tx.description !== title ? tx.description : null, tx.account].filter(Boolean).join(' · '),
    amount: tx.amountValue ?? 0,
    currency,
    isCredit: tx.income || debtLink(tx)?.side === 'borrow',
    date: dateLong(tx.transactionDate),
    category: tx.category,
    categoryId: tx.categoryId,
    categoryEmoji: tx.categoryEmoji,
    account: tx.account,
    accountId: tx.accountId,
    accountProvider: tx.accountProvider,
    ...debtDetailFields(tx),
    accountNote: tx.isItemized && tx.itemCount ? `Applies to all ${tx.itemCount} items — paid as one transaction` : undefined,
    merchant: title,
    merchantAcronym: tx.merchantAcronym,
    merchantLogoUrl: tx.merchantLogoUrl,
    merchantPrimaryColor: tx.merchantPrimaryColor,
    merchantSecondaryColor: tx.merchantSecondaryColor,
    merchantRaw: tx.merchantRaw,
    storeId: tx.storeId,
    merchantVerified: tx.merchantVerified,
    tagIds: tx.tagIds || [],
    goalId: tx.goalId,
    name: tx.description || '',
    notes: tx.description || '',
    // As on /transactions-v2: the title is the merchant, the description is the note.
    nameEditable: false,
    // An itemized total is the sum of its lines.
    amountEditable: !tx.isItemized,
    notesEditable: true,
    similar: all
      .filter((o) => o.id !== tx.id && txName(o).toLowerCase() === lower)
      .slice(0, 2)
      .map((o) => ({
        id: o.id,
        name: txName(o),
        date: new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(new Date(o.transactionDate || o.date)),
        amount: o.amountValue ?? 0,
        currency: o.currency || fallbackCurrency,
        emoji: o.categoryEmoji,
      })),
  };
}

export default function TxDetailSheet({ txId, level = 1, onClose }: { txId: string; level?: number; onClose: () => void }) {
  const { groups, updateTransaction } = useTransactions();
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const all = groups.flatMap((g) => g.items);
  const tx = all.find((t) => t.id === txId);
  if (!tx) return null;
  const fallbackCurrency = currentEnvironment?.baseCurrency || 'PLN';
  const data = toDetail(tx, all, fallbackCurrency);
  const id = tx.id;

  const editors: DetailEditors = {
    async onTags(tagIds) {
      await updateTransaction(id, { tagIds });
    },
    async onCategory(label, emoji, cls, categoryId) {
      if (!categoryId) return;
      await updateTransaction(id, { category: label, categoryEmoji: emoji, categoryClass: cls, categoryId });
    },
    async onMerchant(name, acronym, logoUrl, primaryColor, secondaryColor) {
      if (!currentEnvironmentId) return;
      const saved = await updateTransactionDetails(currentEnvironmentId, id, { merchant: name, acronym, logoUrl, primaryColor, secondaryColor });
      await updateTransaction(id, {
        merchant: saved.merchant?.trim() || name,
        merchantAcronym: saved.merchantAcronym?.trim() || undefined,
        merchantLogoUrl: saved.merchantLogoUrl?.trim() || undefined,
        merchantPrimaryColor: saved.merchantPrimaryColor?.trim() || undefined,
        merchantSecondaryColor: saved.merchantSecondaryColor?.trim() || undefined,
        merchantRaw: saved.merchantRaw?.trim() || undefined,
        storeId: saved.storeId || undefined,
        merchantVerified: Boolean(saved.merchantVerified),
      });
    },
    async onDetails(patch) {
      if (!currentEnvironmentId) return;
      await updateTransactionDetails(currentEnvironmentId, id, patch);
      await updateTransaction(id, {
        ...(patch.description != null ? { description: patch.description } : {}),
        ...(patch.amount != null
          ? { amountValue: patch.amount, amount: formatMoney(patch.amount, data.currency, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
          : {}),
      });
    },
    onGoal(goalId) {
      // Goal links live in the app only (no API), as on /transactions-v2.
      void updateTransaction(id, { goalId });
    },
    async onAccount({ id: accountId, name, provider }) {
      if (!currentEnvironmentId) return;
      const before = { accountId: tx.accountId, account: tx.account, accountProvider: tx.accountProvider };
      await updateTransaction(id, { accountId, account: name, accountProvider: provider });
      try {
        // Saved on the server; the amount moves between the two balances.
        await updateTransactionAccount(currentEnvironmentId, id, accountId);
      } catch (e) {
        await updateTransaction(id, before);
        throw e;
      }
    },
    async onDebt(choice) {
      if (!currentEnvironmentId) return;
      const saved = choice
        ? await linkTransactionToDebt(currentEnvironmentId, id, choice)
        : await unlinkTransactionFromDebt(currentEnvironmentId, id);
      const next = mapApiTransactionToTransaction(saved, fallbackCurrency);
      await updateTransaction(id, {
        type: next.type,
        income: next.income,
        fromAccountId: next.fromAccountId,
        toAccountId: next.toAccountId,
        fromAccountName: next.fromAccountName,
        toAccountName: next.toAccountName,
        fromAccountProvider: next.fromAccountProvider,
        toAccountProvider: next.toAccountProvider,
      });
    },
    async onNotes(notes) {
      if (!currentEnvironmentId) return;
      await updateTransactionDescription(currentEnvironmentId, id, notes);
      await updateTransaction(id, { description: notes });
    },
  };

  return createPortal(
    <div className="vx-activity">
      <DetailSheet key={data.key} data={data} editors={editors} onClose={onClose} zIndex={sheetZ(level)} />
    </div>,
    document.body,
  );
}

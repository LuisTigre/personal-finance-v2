/**
 * TransactionsV2 — Vixuz Activity page, reading real data from the API.
 *
 * Route: /transactions-v2
 *
 * Data: TransactionsContext (GET /api/v1/environments/{env}/transactions, mapped by
 * lib/transactions.ts into date groups, plus recurring occurrences).
 * Add (+) in the global top bar opens the same New Transaction pop-up as /transactions.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTransactions } from '../contexts/TransactionsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { useHeaderSetters } from '../contexts/HeaderActionsContext';
import { createTransaction, type CreateTransactionPayload } from '../api/transactionService';
import { formatCurrency } from '../lib/transactions';
import type { Transaction, TransactionGroup } from '../data/transactions';
import { VixuzHeader, VixuzTransactionList, VixuzTransactionDetail } from '../components/Vixuz';
import type { TransactionDetailData } from '../components/Vixuz';
import TransactionModal from '../components/Transactions/TransactionModal';
import TransactionForm from '../components/Transactions/TransactionForm';

function toDetail(tx: Transaction): TransactionDetailData {
  const title = tx.merchant || tx.description || 'Transaction';
  return {
    id: tx.id,
    title,
    meta: [tx.description && tx.description !== title ? tx.description : null, tx.account].filter(Boolean).join(' · '),
    amount: tx.amount,
    isCredit: tx.income === true,
    date: tx.date,
    category: tx.category || undefined,
    categoryEmoji: tx.categoryEmoji || undefined,
    account: tx.account || undefined,
  };
}

function matches(tx: Transaction, q: string) {
  return [tx.merchant, tx.description, tx.account, tx.category]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(q);
}

export default function TransactionsV2() {
  const { groups, loading, error, totals, reloadTransactions } = useTransactions();
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const { setOnAddTransaction } = useHeaderSetters();
  const currency = currentEnvironment?.baseCurrency || 'PLN';

  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);

  // Global top bar (+) → New Transaction pop-up
  useEffect(() => {
    setOnAddTransaction(() => setIsAddOpen(true));
    return () => setOnAddTransaction(undefined);
  }, [setOnAddTransaction]);

  const handleSaveNew = useCallback(async (data: CreateTransactionPayload) => {
    if (!currentEnvironmentId) throw new Error('No active environment selected');
    await createTransaction(currentEnvironmentId, data);
    await reloadTransactions();
    setIsAddOpen(false);
  }, [currentEnvironmentId, reloadTransactions]);

  const summary = useMemo(() => {
    if (!totals) return undefined;
    return {
      income: formatCurrency(totals.totalIncome, currency),
      spent: formatCurrency(totals.totalExpense, currency),
      balance: formatCurrency(totals.net, currency),
      balancePositive: totals.net >= 0,
    };
  }, [totals, currency]);

  const visibleGroups: TransactionGroup[] = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({ ...g, items: g.items.filter((tx) => matches(tx, q)) }))
      .filter((g) => g.items.length > 0);
  }, [groups, search]);

  const openTx = useMemo(
    () => (openId ? groups.flatMap((g) => g.items).find((tx) => tx.id === openId) ?? null : null),
    [groups, openId],
  );

  return (
    <div className="flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden font-manrope bg-[#010810]">
      <VixuzHeader summary={summary} onSearch={setSearch} searchValue={search} />

      <div
        className="flex-1 min-w-0 overflow-y-auto overscroll-contain"
        style={{ paddingBottom: 'calc(60px + env(safe-area-inset-bottom, 0px))' }}
      >
        <VixuzTransactionList
          groups={visibleGroups}
          activeId={openId}
          onOpen={setOpenId}
          loading={loading && groups.length === 0}
          error={error}
        />
      </div>

      <VixuzTransactionDetail
        open={!!openTx}
        data={openTx ? toDetail(openTx) : null}
        onClose={() => setOpenId(null)}
        readOnly
      />

      <TransactionModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="New Transaction"
        mobileMode="sheet"
      >
        <TransactionForm onSave={handleSaveNew} onCancel={() => setIsAddOpen(false)} />
      </TransactionModal>
    </div>
  );
}

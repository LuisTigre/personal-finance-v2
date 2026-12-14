/**
 * An account's details in a bottom sheet (phones), like a category or a goal:
 * the balance in the header, the balance chart with its ranges, and the
 * account's transactions. A transaction opens in its detail sheet on top and
 * closes back to this one. The list of accounts stays underneath.
 */
import { useState } from 'react';
import type { AccountRange, AccountRecord, AccountTransaction } from '../../types/accounts';
import { formatMoney } from '../../lib/currency';
import StackSheet, { SheetAction } from '../Shared/StackSheet';
import EditIcon from '../Shared/EditIcon';
import TxDetailSheet from '../VixuzActivity/TxDetailSheet';
import AccountDetailView from './AccountDetailView';
import AccountTransactionFeed from './AccountTransactionFeed';

interface Props {
  account: AccountRecord;
  transactions: AccountTransaction[];
  activeRange: AccountRange;
  onRangeChange: (range: AccountRange) => void;
  onEdit: () => void;
  onClose: () => void;
}

export default function AccountDetailSheet({ account, transactions, activeRange, onRangeChange, onEdit, onClose }: Props) {
  const [openTxId, setOpenTxId] = useState<string | null>(null);
  const up = account.trend === 'up';
  const icon = (
    <span className="w-9 h-9 rounded-full bg-[#5b96f1] flex items-center justify-center text-white overflow-hidden border border-white/10">
      <span className={account.icon.length > 2 ? 'material-symbols-outlined text-[17px]' : 'text-[18px]'}>{account.icon}</span>
    </span>
  );

  return (
    <>
      <StackSheet
        leading={icon}
        title={account.name}
        subtitle={
          <span className="flex items-center gap-2">
            <span className="font-semibold text-white/80 tabular-nums">
              {formatMoney(account.balance, account.currency)}
              {account.limit ? ` / ${formatMoney(account.limit, account.currency)}` : ''}
            </span>
            <span className={`tabular-nums ${up ? 'text-[#22c55e]' : 'text-[#ef4444]'}`}>
              {up ? '▲' : '▼'} {Math.abs(account.changePercent).toFixed(2)}%
            </span>
          </span>
        }
        onClose={onClose}
        actions={
          <SheetAction label="Edit account" onClick={onEdit}>
            <EditIcon size={15} />
          </SheetAction>
        }
      >
        <AccountDetailView account={account} activeRange={activeRange} onRangeChange={onRangeChange} chartOnly />
        <div className="mt-2 flex items-center justify-between px-4">
          <h3 className="text-[13px] font-semibold">Transactions</h3>
          <span className="text-[11px] text-[#7d8590]">{transactions.length}</span>
        </div>
        {transactions.length === 0 ? (
          <p className="px-4 py-6 text-center text-[12px] text-[#7d8590]">No transactions in this account yet.</p>
        ) : (
          <AccountTransactionFeed transactions={transactions} currency={account.currency} onOpen={setOpenTxId} compact />
        )}
      </StackSheet>
      {openTxId && <TxDetailSheet txId={openTxId} level={1} onClose={() => setOpenTxId(null)} />}
    </>
  );
}

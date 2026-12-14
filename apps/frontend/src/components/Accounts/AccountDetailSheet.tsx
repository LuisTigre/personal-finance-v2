/**
 * An account's details in a bottom sheet (phones), like a category or a goal:
 * the balance in the header, the balance chart with its ranges, and the
 * account's transactions. A transaction opens in its detail sheet on top and
 * closes back to this one. The list of accounts stays underneath.
 * Editing follows the app's pattern: the pencil turns into ✓, the fields
 * show at the top of the sheet, ✓ saves, and closing the sheet cancels.
 */
import { useState, type ReactNode } from 'react';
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
  /** Editing in place: the pencil has turned into ✓ and the form shows. */
  editing: boolean;
  editForm: ReactNode;
  /** Shown under the header, above the chart (a debt's payment plan). */
  extra?: ReactNode;
  canSave: boolean;
  onEdit: () => void;
  onSave: () => void;
  onDelete: () => void;
  /** Closing while editing cancels the edit. */
  onClose: () => void;
}

export default function AccountDetailSheet({ account, transactions, activeRange, onRangeChange, editing, editForm, extra, canSave, onEdit, onSave, onDelete, onClose }: Props) {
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
              {up ? '▲' : '▼'} {formatMoney(Math.abs(account.changeAmount ?? 0), account.currency)}
            </span>
          </span>
        }
        onClose={onClose}
        actions={
          <>
            <SheetAction
              label={editing ? 'Save account' : 'Edit account'}
              active={editing}
              onClick={() => (editing ? canSave && onSave() : onEdit())}
            >
              {editing ? <span className="material-symbols-outlined text-[16px] leading-none">check</span> : <EditIcon size={15} />}
            </SheetAction>
            <SheetAction label="Delete account" danger onClick={onDelete}>
              <span className="material-symbols-outlined text-[16px] leading-none">delete</span>
            </SheetAction>
          </>
        }
      >
        {editing && (
          <form
            className="flex flex-col gap-4 px-4 py-4 border-b border-white/[0.06]"
            onSubmit={(e) => { e.preventDefault(); if (canSave) onSave(); }}
          >
            {editForm}
            {/* Enter in a field saves, like the ✓. */}
            <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
          </form>
        )}
        {extra}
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

import { useState } from 'react';
import type { AccountRecord } from '../../types/accounts';
import {
  createDebtType,
  debtTypeLabel,
  deleteDebtType,
  updateDebtType,
  type DebtType,
} from '../../api/debtTypeService';
import { formatMoney } from '../../lib/currency';
import { confirmDialog } from '../Shared/confirmDialog';
import type { DebtFilter } from '../../lib/debtFilter';

/** Money still owed on these debts (their balances are negative). */
function owed(accounts: AccountRecord[]): number {
  return Math.abs(accounts.reduce((sum, account) => sum + Math.min(0, account.balance), 0));
}

interface Props {
  environmentId: string;
  /** Debt accounts only (credit cards have no debt type). */
  debts: AccountRecord[];
  types: DebtType[];
  filter: DebtFilter;
  currency: string;
  onFilterChange: (filter: DebtFilter) => void;
  /** Reload types and accounts after a type was added, renamed or deleted. */
  onTypesChanged: () => Promise<void> | void;
}

const chip = 'shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors';
const chipIdle = 'border-white/10 text-[#8b9bb4] hover:text-white hover:border-white/20';
const chipActive = 'border-[#5b96f1]/60 bg-[#5b96f1]/15 text-white';
const input = 'bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-[13px] placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50';

/**
 * Filter chips over the Debts section, one per debt type in use, each with what
 * is still owed, plus "Manage" to add, rename or delete types.
 */
export default function DebtTypeFilter({ environmentId, debts, types, filter, currency, onFilterChange, onTypesChanged }: Props) {
  const [managing, setManaging] = useState(false);
  const used = types.filter((type) => debts.some((debt) => debt.debtTypeId === type.id));
  const untyped = debts.filter((debt) => !debt.debtTypeId);

  const option = (key: DebtFilter, label: string, accounts: AccountRecord[]) => (
    <button
      key={key}
      type="button"
      className={`${chip} ${filter === key ? chipActive : chipIdle}`}
      onClick={() => onFilterChange(filter === key && key !== 'all' ? 'all' : key)}
      aria-pressed={filter === key}
    >
      {label} <span className="ml-1 tabular-nums opacity-70">{formatMoney(owed(accounts), currency)}</span>
    </button>
  );

  return (
    <div className="px-4 md:px-8 pb-3">
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {option('all', 'All', debts)}
        {used.map((type) => option(type.id, debtTypeLabel(type), debts.filter((debt) => debt.debtTypeId === type.id)))}
        {untyped.length > 0 && option('none', 'No type', untyped)}
        <button
          type="button"
          className={`${chip} ${managing ? chipActive : chipIdle} flex items-center gap-1`}
          onClick={() => setManaging((open) => !open)}
          aria-expanded={managing}
        >
          <span className="material-symbols-outlined text-[14px] leading-none">tune</span>
          Types
        </button>
      </div>
      {managing && (
        <ManageDebtTypes environmentId={environmentId} types={types} onChanged={onTypesChanged} />
      )}
    </div>
  );
}

function ManageDebtTypes({ environmentId, types, onChanged }: {
  environmentId: string;
  types: DebtType[];
  onChanged: () => Promise<void> | void;
}) {
  const [newEmoji, setNewEmoji] = useState('');
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<unknown>, failure: string) => {
    setBusy(true);
    try {
      await work();
      await onChanged();
      return true;
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      alert(status === 409 ? 'A debt type with this name already exists.' : failure);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    const name = newName.trim();
    if (!name) return;
    const done = await run(() => createDebtType(environmentId, { name, emoji: newEmoji.trim() || null }), 'Could not add the debt type.');
    if (done) {
      setNewName('');
      setNewEmoji('');
    }
  };

  return (
    <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.02] p-3 flex flex-col gap-2">
      <p className="text-[11px] text-[#6b7c94]">Debt types group your debts. Deleting one keeps its debts, without a type.</p>
      {types.map((type) => (
        <TypeRow key={type.id} type={type} busy={busy} run={run} environmentId={environmentId} />
      ))}
      <form
        className="flex items-center gap-2 pt-1"
        onSubmit={(e) => { e.preventDefault(); void add(); }}
      >
        <input value={newEmoji} onChange={(e) => setNewEmoji(e.target.value)} placeholder="🙂" aria-label="Emoji" className={`${input} w-12 text-center`} maxLength={16} />
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New type, e.g. Family" aria-label="New debt type name" className={`${input} flex-1 min-w-0`} maxLength={60} />
        <button type="submit" disabled={busy || !newName.trim()} aria-label="Add debt type" className="shrink-0 rounded-lg bg-[#5b96f1] px-3 py-2 text-[12px] font-bold text-white disabled:opacity-40">Add</button>
      </form>
    </div>
  );
}

function TypeRow({ type, busy, run, environmentId }: {
  type: DebtType;
  busy: boolean;
  environmentId: string;
  run: (work: () => Promise<unknown>, failure: string) => Promise<boolean>;
}) {
  const [emoji, setEmoji] = useState(type.emoji ?? '');
  const [name, setName] = useState(type.name);
  const changed = name.trim() !== type.name || (emoji.trim() || null) !== (type.emoji ?? null);

  const save = () => {
    if (!name.trim() || !changed) return;
    void run(() => updateDebtType(environmentId, type.id, { name: name.trim(), emoji: emoji.trim() || null, sortOrder: type.sortOrder }), 'Could not rename the debt type.');
  };

  const remove = async () => {
    const message = type.accountCount === 0
      ? 'No debt uses it.'
      : type.accountCount === 1
        ? 'Its debt stays, without a type.'
        : `Its ${type.accountCount} debts stay, without a type.`;
    const confirmed = await confirmDialog({ title: `Delete "${type.name}"?`, message });
    if (confirmed) void run(() => deleteDebtType(environmentId, type.id), 'Could not delete the debt type.');
  };

  return (
    <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <input value={emoji} onChange={(e) => setEmoji(e.target.value)} aria-label={`${type.name} emoji`} className={`${input} w-12 text-center`} maxLength={16} />
      <input value={name} onChange={(e) => setName(e.target.value)} aria-label={`${type.name} name`} className={`${input} flex-1 min-w-0`} maxLength={60} />
      <span className="w-6 text-right text-[11px] tabular-nums text-[#4e617d]" title="Debts of this type">{type.accountCount}</span>
      <button
        type="submit"
        disabled={busy || !changed || !name.trim()}
        aria-label={`Save ${type.name}`}
        title="Save"
        className="shrink-0 w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-[#22c55e] disabled:opacity-0"
      >
        <span className="material-symbols-outlined text-[16px] leading-none">check</span>
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => void remove()}
        aria-label={`Delete ${type.name}`}
        title="Delete"
        className="shrink-0 w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-[#ef4444]/80 hover:text-[#ef4444]"
      >
        <span className="material-symbols-outlined text-[16px] leading-none">delete</span>
      </button>
    </form>
  );
}

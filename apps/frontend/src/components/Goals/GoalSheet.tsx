/**
 * A goal's details in a bottom sheet (phones): progress, this year's
 * contributions and the linked transactions. Tapping a transaction opens its
 * detail sheet on top of this one; closing it comes back here. Edit and delete
 * happen in the sheet too, so the goals list never leaves the screen.
 */
import { useState } from 'react';
import { useGoals, type SavedGoal } from '../../contexts/GoalsContext';
import { useTransactions } from '../../contexts/TransactionsContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { formatMoney } from '../../lib/currency';
import StackSheet, { SheetAction } from '../Shared/StackSheet';
import SheetTxList from '../Shared/SheetTxList';
import TxDetailSheet from '../VixuzActivity/TxDetailSheet';
import EditIcon from '../Shared/EditIcon';

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export default function GoalSheet({ goal, onClose }: { goal: SavedGoal; onClose: () => void }) {
  const { calculateGoalProgress, updateGoal, deleteGoal } = useGoals();
  const { groups } = useTransactions();
  const { currentEnvironment } = useEnvironment();
  const currency = currentEnvironment?.baseCurrency || 'PLN';
  const fmt = (n: number) => formatMoney(n, currency);

  const [openTxId, setOpenTxId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name: goal.name, emoji: goal.emoji ?? '', target: String(goal.targetAmount || '') });
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const allTxs = groups.flatMap((g) => g.items);
  const linked = allTxs.filter((tx) => tx.goalId === goal.id);
  const saved = calculateGoalProgress(goal.id, allTxs);
  const target = goal.targetAmount || 0;
  const pct = target > 0 ? Math.max(0, Math.min(100, (saved / target) * 100)) : 0;
  const toGo = Math.max(0, target - saved);

  // This year's contributions per month: money in adds, money out takes away.
  const year = new Date().getFullYear();
  const monthly = Array.from({ length: 12 }, () => 0);
  linked.forEach((tx) => {
    const d = new Date(tx.transactionDate || tx.date);
    if (d.getFullYear() !== year) return;
    const amount = Math.abs(tx.amountValue ?? 0);
    monthly[d.getMonth()] += tx.income ? amount : -amount;
  });
  const maxMonth = Math.max(1, ...monthly.map(Math.abs));
  const nowMonth = new Date().getMonth();

  function startEdit() {
    setDraft({ name: goal.name, emoji: goal.emoji ?? '', target: String(goal.targetAmount || '') });
    setError(null);
    setEditing(true);
  }

  async function save() {
    const targetAmount = Number(draft.target.replace(/\s/g, '').replace(',', '.'));
    if (!draft.name.trim()) { setError('Enter a name.'); return; }
    if (!Number.isFinite(targetAmount) || targetAmount < 0) { setError('Enter a valid target.'); return; }
    setBusy('save');
    setError(null);
    try {
      await updateGoal(goal.id, { name: draft.name.trim(), emoji: draft.emoji || undefined, targetAmount });
      setEditing(false);
    } catch (e) {
      console.error('Failed to update goal:', e);
      setError('Could not save the goal.');
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete the goal "${goal.name}"? Linked transactions stay; only the link goes.`)) return;
    setBusy('delete');
    try {
      await deleteGoal(goal.id);
      onClose();
    } catch (e) {
      console.error('Failed to delete goal:', e);
      setError('Could not delete the goal.');
      setBusy(null);
    }
  }

  return (
    <>
      <StackSheet
        level={0}
        leading={goal.emoji || '🎯'}
        title={goal.name}
        subtitle={target > 0 ? `Goal ${fmt(target)}` : 'No target set'}
        onClose={onClose}
        actions={
          <>
            <SheetAction label={editing ? 'Cancel edit' : 'Edit goal'} active={editing} onClick={() => (editing ? setEditing(false) : startEdit())}>
              <EditIcon size={15} />
            </SheetAction>
            <SheetAction label="Delete goal" danger onClick={() => { void remove(); }}>
              <span className="material-symbols-outlined text-[16px] leading-none">delete</span>
            </SheetAction>
          </>
        }
      >
        {error && <p className="px-4 pt-3 text-[12px] text-red-400">{error}</p>}

        {editing ? (
          <div className="px-4 py-4 space-y-3">
            <div className="flex gap-3">
              <label className="w-16">
                <span className="block text-[10px] font-extrabold uppercase tracking-[1px] text-[#7d8590] mb-1">Emoji</span>
                <input
                  value={draft.emoji}
                  onChange={(e) => setDraft((d) => ({ ...d, emoji: e.target.value }))}
                  placeholder="🎯"
                  className="w-full h-11 rounded-xl bg-white/[0.04] border border-white/10 text-center text-[20px] outline-none focus:border-[#5b96f1]"
                />
              </label>
              <label className="flex-1">
                <span className="block text-[10px] font-extrabold uppercase tracking-[1px] text-[#7d8590] mb-1">Name</span>
                <input
                  value={draft.name}
                  onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                  className="w-full h-11 rounded-xl bg-white/[0.04] border border-white/10 px-3 text-[15px] font-semibold outline-none focus:border-[#5b96f1]"
                />
              </label>
            </div>
            <label className="block">
              <span className="block text-[10px] font-extrabold uppercase tracking-[1px] text-[#7d8590] mb-1">Target ({currency})</span>
              <input
                inputMode="decimal"
                value={draft.target}
                onChange={(e) => setDraft((d) => ({ ...d, target: e.target.value }))}
                className="w-full h-11 rounded-xl bg-white/[0.04] border border-white/10 px-3 text-[15px] font-semibold tabular-nums outline-none focus:border-[#5b96f1]"
              />
            </label>
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={() => setEditing(false)} className="flex-1 h-11 rounded-xl border border-white/10 text-[13px] font-bold text-[#8a94a6]">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => { void save(); }}
                disabled={busy === 'save'}
                className="flex-1 h-11 rounded-xl bg-[#5b96f1] text-[13px] font-bold text-white disabled:opacity-50"
              >
                {busy === 'save' ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Progress */}
            <div className="mx-4 mt-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 flex items-center gap-5">
              <div className="relative w-20 h-20 shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96">
                  <circle cx="48" cy="48" r="38" fill="none" stroke="#1e293b" strokeWidth="9" />
                  <circle
                    cx="48" cy="48" r="38" fill="none"
                    stroke={pct >= 100 ? '#10b981' : '#4e96f1'} strokeWidth="9" strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 38}`}
                    strokeDashoffset={`${2 * Math.PI * 38 * (1 - pct / 100)}`}
                    className="transition-all duration-700"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[14px] font-bold">{pct.toFixed(0)}%</span>
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <Stat label="Saved" value={fmt(saved)} className="text-[#4e96f1]" />
                <Stat label="To go" value={fmt(toGo)} />
                {target > 0 && <Stat label="Target" value={fmt(target)} className="text-[#7d8590]" />}
              </div>
            </div>

            {/* This year, month by month */}
            <div className="mx-4 mt-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 pt-3 pb-2">
              <p className="text-[10px] font-extrabold uppercase tracking-[1.2px] text-[#7d8590]">Contributions in {year}</p>
              <div className="mt-3 h-20 grid grid-cols-12 gap-1 items-end">
                {monthly.map((v, i) => (
                  <div key={i} className="flex flex-col items-center justify-end h-full">
                    {v !== 0 && (
                      <div
                        className={`w-2 rounded-full ${v > 0 ? 'bg-[#4e96f1]' : 'bg-red-400'}`}
                        style={{ height: `${Math.max(6, (Math.abs(v) / maxMonth) * 100)}%` }}
                        title={fmt(v)}
                      />
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-1.5 grid grid-cols-12 gap-1">
                {MONTHS.map((m, i) => (
                  <span key={i} className={`text-center text-[9px] font-bold ${i === nowMonth ? 'text-white' : 'text-[#484f58]'}`}>{m}</span>
                ))}
              </div>
            </div>

            {/* Linked transactions */}
            <div className="mt-4 flex items-center justify-between px-4">
              <h3 className="text-[13px] font-semibold">Transactions</h3>
              <span className="text-[11px] text-[#7d8590]">{linked.length}</span>
            </div>
            <SheetTxList
              transactions={linked}
              currency={currency}
              onOpen={setOpenTxId}
              empty="No transactions linked yet. Open a transaction and use “Link to goal”."
            />
          </>
        )}
      </StackSheet>

      {openTxId && <TxDetailSheet txId={openTxId} level={1} onClose={() => setOpenTxId(null)} />}
    </>
  );
}

function Stat({ label, value, className = 'text-white' }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-[10px] font-extrabold uppercase tracking-[1px] text-[#7d8590]">{label}</span>
      <span className={`text-[14px] font-bold tabular-nums truncate ${className}`}>{value}</span>
    </div>
  );
}

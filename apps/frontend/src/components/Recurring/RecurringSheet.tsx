/**
 * A recurring event's details in a bottom sheet (phones), laid out like a goal's
 * or a category's sheet: the next payment, "Mark as paid", this year month by
 * month and the payments, which are real transactions. Tapping a payment opens
 * its transaction on top; the link icon takes it off this event.
 */
import { useState } from 'react';
import type { RecurringEvent } from '../../contexts/RecurringEventsContext';
import { useTransactions } from '../../contexts/TransactionsContext';
import { formatMoney } from '../../lib/currency';
import StackSheet, { SheetAction } from '../Shared/StackSheet';
import TxDetailSheet from '../VixuzActivity/TxDetailSheet';
import EditIcon from '../Shared/EditIcon';
import { confirmDialog } from '../Shared/confirmDialog';
import RecurringPaymentPicker from './RecurringPaymentPicker';
import RecurringForm from './RecurringForm';
import { draftFrom, eventFrom } from './recurringDraft';

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

const FREQ_LABEL: Record<string, string> = {
  weekly: 'Weekly',
  'bi-weekly': 'Every 2 weeks',
  monthly: 'Monthly',
  annually: 'Yearly',
  custom: 'Custom',
};

interface RecurringSheetProps {
  event: RecurringEvent;
  currencyCode: string;
  /** Saves an edit made in the sheet. */
  onSave: (id: string, event: Omit<RecurringEvent, 'id' | 'occurrences'>) => Promise<void>;
  /** Open with the form showing (e.g. "Edit" chosen from the list's menu). */
  startEditing?: boolean;
  onRemove: (id: string) => Promise<void>;
  onMarkOccurred: (id: string) => Promise<void>;
  onLinkPayment: (eventId: string, transactionId: string) => Promise<void>;
  onUnmarkOccurrence: (eventId: string, occurrenceId: string) => Promise<void>;
  onClose: () => void;
}

function daysUntil(isoDate: string): number {
  const today = new Date();
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = isoDate.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - start) / 86_400_000);
}

function dueLabel(isoDate: string): { text: string; overdue: boolean } {
  const days = daysUntil(isoDate);
  if (days < 0) return { text: `Overdue by ${-days} day${days === -1 ? '' : 's'}`, overdue: true };
  if (days === 0) return { text: 'Due today', overdue: false };
  if (days === 1) return { text: 'Due tomorrow', overdue: false };
  return { text: `Due in ${days} days`, overdue: false };
}

function shortDate(isoDate: string, withYear = false): string {
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}) });
}

export default function RecurringSheet({
  event, currencyCode, onSave, startEditing = false, onRemove, onMarkOccurred, onLinkPayment, onUnmarkOccurrence, onClose,
}: RecurringSheetProps) {
  const { groups } = useTransactions();
  const fmt = (n: number) => formatMoney(n, currencyCode);
  const [picking, setPicking] = useState(false);
  const [openTxId, setOpenTxId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(startEditing);
  const [draft, setDraft] = useState(() => draftFrom(event));
  const [saving, setSaving] = useState(false);

  function startEdit() {
    setDraft(draftFrom(event));
    setError(null);
    setEditing(true);
  }

  async function save() {
    const result = eventFrom(draft, event);
    if ('error' in result) { setError(result.error); return; }
    setSaving(true);
    setError(null);
    try {
      await onSave(event.id, result.event);
      setEditing(false);
    } catch {
      setError('Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const due = dueLabel(event.nextDate);
  const isIncome = event.type === 'INCOME';
  const known = new Set(groups.flatMap((g) => g.items).map((tx) => tx.id));

  // This year's payments, month by month.
  const year = new Date().getFullYear();
  const monthly = Array.from({ length: 12 }, () => 0);
  event.occurrences.forEach((o) => {
    const d = new Date(`${o.date}T12:00:00`);
    if (d.getFullYear() === year) monthly[d.getMonth()] += o.amount;
  });
  const maxMonth = Math.max(1, ...monthly);
  const nowMonth = new Date().getMonth();
  const paidThisYear = monthly.reduce((s, v) => s + v, 0);
  const payments = event.occurrences.slice().reverse(); // newest first

  async function remove() {
    if (!(await confirmDialog({ title: `Delete "${event.name}"?`, message: 'Its payments stay as transactions; only their link to this recurring goes.' }))) return;
    try {
      await onRemove(event.id);
      onClose();
    } catch {
      setError('Could not delete. Please try again.');
    }
  }

  async function unlink(transactionId: string) {
    if (!(await confirmDialog({ title: 'Unlink this payment?', message: 'The transaction stays; it just stops counting as a payment of this recurring.', confirmLabel: 'Unlink' }))) return;
    setBusyId(transactionId);
    setError(null);
    try {
      await onUnmarkOccurrence(event.id, transactionId);
    } catch {
      setError('Could not unlink. Please try again.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <StackSheet
        level={0}
        leading={event.icon || '🔄'}
        title={event.name}
        subtitle={[FREQ_LABEL[event.frequency] ?? event.frequency, event.category && event.category !== 'UNCATEGORIZED' ? event.category.toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : null].filter(Boolean).join(' · ')}
        onClose={onClose}
        actions={
          <>
            <SheetAction label={editing ? 'Save recurring' : 'Edit recurring'} active={editing} onClick={() => { if (editing) { if (!saving) void save(); } else startEdit(); }}>
              {editing ? <span className="material-symbols-outlined text-[16px] leading-none">check</span> : <EditIcon size={15} />}
            </SheetAction>
            <SheetAction label="Delete recurring" danger onClick={() => { void remove(); }}>
              <span className="material-symbols-outlined text-[16px] leading-none">delete</span>
            </SheetAction>
          </>
        }
      >
        {error && <p className="px-4 pt-3 text-[12px] text-red-400">{error}</p>}

        {editing ? (
          <RecurringForm draft={draft} onChange={(d) => { setDraft(d); setError(null); }} currencyCode={currencyCode} />
        ) : (<>
        {/* Next payment */}
        <div className="mx-4 mt-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-[1.2px] text-[#7d8590]">{isIncome ? 'Next income' : 'Next payment'}</p>
              <p className="mt-1 text-[22px] font-bold tabular-nums leading-tight">{fmt(event.amount)}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[13px] font-semibold">{shortDate(event.nextDate, true)}</p>
              <p className={`mt-0.5 text-[11px] font-bold ${due.overdue ? 'text-red-400' : 'text-[#7d8590]'}`}>{due.text}</p>
            </div>
          </div>

          {picking ? (
            <div className="mt-3 pt-3 border-t border-white/[0.06]">
              <RecurringPaymentPicker
                bare
                event={event}
                currencyCode={currencyCode}
                onLink={async (transactionId) => { await onLinkPayment(event.id, transactionId); setPicking(false); }}
                onPaidElsewhere={async () => { await onMarkOccurred(event.id); setPicking(false); }}
                onCancel={() => setPicking(false)}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setPicking(true)}
              className="mt-3 w-full h-11 rounded-xl bg-[#22c55e] text-white text-[13px] font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
            >
              <span className="material-symbols-outlined text-[18px] leading-none">check_circle</span>
              {isIncome ? 'Mark as received' : 'Mark as paid'}
            </button>
          )}
        </div>

        {/* This year, month by month */}
        <div className="mx-4 mt-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 pt-3 pb-2">
          <div className="flex items-baseline justify-between">
            <p className="text-[10px] font-extrabold uppercase tracking-[1.2px] text-[#7d8590]">{isIncome ? 'Received' : 'Paid'} in {year}</p>
            <p className="text-[13px] font-bold tabular-nums">{fmt(paidThisYear)}</p>
          </div>
          <div className="mt-3 h-16 grid grid-cols-12 gap-1 items-end">
            {monthly.map((v, i) => (
              <div key={i} className="flex flex-col items-center justify-end h-full">
                {v > 0 && (
                  <div className="w-2 rounded-full bg-[#4e96f1]" style={{ height: `${Math.max(8, (v / maxMonth) * 100)}%` }} title={fmt(v)} />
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

        {/* Payments: real transactions linked to this recurring */}
        <div className="mt-4 flex items-center justify-between px-4">
          <h3 className="text-[13px] font-semibold">Payments</h3>
          <span className="text-[11px] text-[#7d8590]">{payments.length}</span>
        </div>
        {payments.length === 0 ? (
          <p className="px-4 py-6 text-center text-[12px] text-[#7d8590]">No payments yet. Use “{isIncome ? 'Mark as received' : 'Mark as paid'}” to link the transaction.</p>
        ) : (
          <div className="pt-1">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center gap-1 pr-2">
                <button
                  type="button"
                  disabled={!known.has(p.id)}
                  onClick={() => setOpenTxId(p.id)}
                  className="min-w-0 flex-1 flex items-center gap-3 pl-4 py-2.5 text-left hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors disabled:cursor-default"
                >
                  <span className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.06] flex items-center justify-center text-[16px] shrink-0">{event.icon || '🔄'}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-white truncate">{p.merchant || event.name}</span>
                    <span className="block text-[11px] text-[#7d8590] truncate">{shortDate(p.date, true)}</span>
                  </span>
                  <span className="text-[13px] font-bold tabular-nums whitespace-nowrap">{fmt(p.amount)}</span>
                </button>
                <button
                  type="button"
                  aria-label="Unlink this payment"
                  disabled={busyId === p.id}
                  onClick={() => { void unlink(p.id); }}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#7d8590] hover:text-red-400 hover:bg-white/[0.05] shrink-0 disabled:opacity-40"
                >
                  <span className="material-symbols-outlined text-[18px] leading-none">link_off</span>
                </button>
              </div>
            ))}
          </div>
        )}
        </>)}
      </StackSheet>

      {openTxId && <TxDetailSheet txId={openTxId} level={1} onClose={() => setOpenTxId(null)} />}
    </>
  );
}

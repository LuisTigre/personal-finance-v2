import { useEffect, useState } from 'react';
import type { RecurringEvent } from '../../contexts/RecurringEventsContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { listTransactions, type ApiTransactionResponse } from '../../api/transactionService';
import { formatMoney } from '../../lib/currency';

interface RecurringPaymentPickerProps {
  event: RecurringEvent;
  currencyCode: string;
  onLink: (transactionId: string) => Promise<void>;
  onPaidElsewhere: () => Promise<void>;
  onCancel: () => void;
  /** Inside a sheet's card: no box of its own. */
  bare?: boolean;
}

/** How far back to look for the payment: one cycle before the due date, plus a week. */
const LOOKBACK_DAYS: Record<string, number> = {
  weekly: 14,
  'bi-weekly': 21,
  monthly: 40,
  annually: 380,
  custom: 40,
};

const MAX_SHOWN = 8;

function words(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 3);
}

/** Merchant likeness first, then how close the amount is, then the newest. */
function score(tx: ApiTransactionResponse, event: RecurringEvent): number {
  const name = words(event.name);
  const merchant = (tx.merchant || tx.description || '').toLowerCase();
  const nameHit = name.some((w) => merchant.includes(w)) ? 2 : 0;
  const amount = Math.abs(Number(tx.amount) || 0);
  const amountHit = event.amount > 0 && Math.abs(amount - event.amount) <= event.amount * 0.1 ? 1 : 0;
  return nameHit + amountHit;
}

/**
 * "Mark as paid" asks which real transaction paid the bill, so the payment is the bank's own
 * record and nothing is counted twice. Paid in cash or elsewhere: the date just moves on.
 */
export default function RecurringPaymentPicker({ event, currencyCode, onLink, onPaidElsewhere, onCancel, bare = false }: RecurringPaymentPickerProps) {
  const { currentEnvironmentId } = useEnvironment();
  const [candidates, setCandidates] = useState<ApiTransactionResponse[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!currentEnvironmentId) return;
    let cancelled = false;
    const due = new Date(`${event.nextDate}T12:00:00Z`);
    const start = new Date(Math.min(due.getTime(), Date.now()));
    start.setUTCDate(start.getUTCDate() - (LOOKBACK_DAYS[event.frequency] ?? 40));
    const type = event.type ?? 'EXPENSE';
    const linked = new Set(event.occurrences.map((o) => o.id));

    listTransactions(currentEnvironmentId, { from: start.toISOString(), to: new Date().toISOString(), type })
      .then((response) => {
        if (cancelled) return;
        const list = response.items
          .filter((tx) => !tx.parentId && !linked.has(tx.id) && !tx.recurringItemId)
          .map((tx) => ({ tx, s: score(tx, event) }))
          .sort((a, b) => b.s - a.s || b.tx.transactionDate.localeCompare(a.tx.transactionDate))
          .slice(0, MAX_SHOWN)
          .map(({ tx }) => tx);
        setCandidates(list);
      })
      .catch(() => {
        if (!cancelled) {
          setCandidates([]);
          setError('Could not load your transactions.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [currentEnvironmentId, event]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch {
      setError('Could not save. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div className={bare ? 'space-y-2' : 'p-5 rounded-[24px] bg-white/[0.03] border border-white/[0.08] space-y-3'} data-testid="recurring-payment-picker">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-bold text-white">Which transaction paid it?</p>
        <button
          onClick={onCancel}
          aria-label="Close"
          className="w-9 h-9 flex items-center justify-center rounded-full bg-white/5 text-[#4e617d] hover:text-white transition-all"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>

      {candidates === null ? (
        <p className="text-[12px] text-[#4e617d] py-2">Looking for recent transactions…</p>
      ) : candidates.length === 0 ? (
        <p className="text-[12px] text-[#4e617d] py-2">No recent transaction found.</p>
      ) : (
        <div className="space-y-1.5">
          {candidates.map((tx) => (
            <button
              key={tx.id}
              disabled={busy}
              onClick={() => run(() => onLink(tx.id))}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.06] text-left transition-all disabled:opacity-50"
            >
              <span className="min-w-0">
                <span className="block text-[14px] font-bold text-white truncate">{tx.merchant || tx.description || 'Transaction'}</span>
                <span className="block text-[11px] text-[#4e617d]">
                  {new Date(tx.transactionDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  {tx.accountName ? ` · ${tx.accountName}` : ''}
                </span>
              </span>
              <span className="text-[14px] font-black text-white tabular-nums shrink-0">
                {formatMoney(Math.abs(Number(tx.amount) || 0), tx.currency || currencyCode)}
              </span>
            </button>
          ))}
        </div>
      )}

      {error && <p className="text-[12px] text-[#ef4444]">{error}</p>}

      <button
        disabled={busy}
        onClick={() => run(onPaidElsewhere)}
        className="w-full h-11 rounded-[16px] bg-white/[0.04] border border-white/10 text-[12px] font-bold text-[#8a94a6] hover:text-white transition-all disabled:opacity-50"
      >
        Paid another way — move to the next date
      </button>
    </div>
  );
}

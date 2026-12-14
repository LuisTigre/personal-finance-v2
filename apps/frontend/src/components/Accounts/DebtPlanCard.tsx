/**
 * A debt to a person or a loan, paid back little by little: how much is still
 * owed, how much has been paid, and, with a monthly payment set (pencil), how
 * many payments are left and when it is paid off. "Record payment" moves money
 * from one of the user's accounts into the debt: a transfer, so it shrinks the
 * debt and is never counted as spending.
 */
import { useState } from 'react';
import type { AccountRecord, AccountTransaction } from '../../types/accounts';
import { formatMoney } from '../../lib/currency';

interface Props {
  account: AccountRecord;
  transactions: AccountTransaction[];
  /** Accounts a payment can come from (same currency, not debts). */
  payFrom: AccountRecord[];
  onPay: (fromAccountId: string, amount: number) => Promise<void>;
  className?: string;
}

const BALANCE_ADJUSTMENT = 'BALANCE ADJUSTMENT';

export default function DebtPlanCard({ account, transactions, payFrom, onPay, className = '' }: Props) {
  const owed = Math.max(0, -account.balance);
  // Payments are the transfers that came into the debt; a balance correction is not a payment.
  const paid = transactions
    .filter((tx) => tx.income && tx.type === 'TRANSFER' && tx.category !== BALANCE_ADJUSTMENT)
    .reduce((sum, tx) => sum + tx.amount, 0);
  const total = owed + paid;
  const progress = total > 0 ? Math.min(1, paid / total) : 0;
  const monthly = account.monthlyPayment && account.monthlyPayment > 0 ? account.monthlyPayment : null;
  const paymentsLeft = monthly && owed > 0 ? Math.ceil(owed / monthly - 1e-9) : 0;
  const payoff = new Date();
  payoff.setMonth(payoff.getMonth() + paymentsLeft);
  const payoffLabel = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(payoff);
  const money = (v: number) => formatMoney(v, account.currency);

  const [paying, setPaying] = useState(false);
  const [fromId, setFromId] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startPayment = () => {
    setFromId(payFrom[0]?.id ?? '');
    const suggested = monthly ? Math.min(monthly, owed) : owed;
    setAmount(suggested > 0 ? suggested.toFixed(2) : '');
    setError(null);
    setPaying(true);
  };

  const parsed = parseFloat(amount.replace(/\s/g, '').replace(',', '.'));
  const canPay = !busy && !!fromId && Number.isFinite(parsed) && parsed > 0;

  const submit = async () => {
    if (!canPay) return;
    setBusy(true);
    setError(null);
    try {
      await onPay(fromId, Math.round(parsed * 100) / 100);
      setPaying(false);
    } catch {
      setError('The payment was not saved. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`rounded-2xl border border-white/[0.06] bg-white/[0.03] p-4 ${className}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6b7c94]">
          {owed > 0 ? 'Still to pay' : 'Paid off'}
        </span>
        <span className={`text-[20px] font-bold tabular-nums ${owed > 0 ? 'text-[#f97316]' : 'text-[#22c55e]'}`}>
          {owed > 0 ? money(owed) : '🎉'}
        </span>
      </div>

      <div className="mt-3 h-2 rounded-full bg-white/[0.06] overflow-hidden" aria-label={`${Math.round(progress * 100)}% paid`}>
        <div className="h-full rounded-full bg-[#22c55e] transition-all" style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-[#6b7c94] tabular-nums">
        <span>Paid {money(paid)}</span>
        <span>of {money(total)}</span>
      </div>

      <p className="mt-3 text-[12px] leading-snug text-[#8a94a6]">
        {owed <= 0
          ? 'Nothing left to pay.'
          : monthly
            ? <>Paying <span className="text-white font-semibold">{money(monthly)}</span> a month: {paymentsLeft} {paymentsLeft === 1 ? 'payment' : 'payments'} left, paid off by <span className="text-white font-semibold">{payoffLabel}</span>.</>
            : 'Set a monthly payment with the pencil to see when it is paid off.'}
      </p>

      {owed > 0 && !paying && (
        <button
          type="button"
          onClick={startPayment}
          disabled={payFrom.length === 0}
          className="mt-3 w-full py-2.5 rounded-lg bg-[#5b96f1] hover:bg-[#4a7fd8] disabled:opacity-40 text-white text-sm font-medium transition-colors"
        >
          Record payment
        </button>
      )}
      {owed > 0 && payFrom.length === 0 && (
        <p className="mt-2 text-[11px] text-[#4e617d]">Add an account in {account.currency} to pay from.</p>
      )}

      {paying && (
        <form
          className="mt-3 flex flex-col gap-3"
          onSubmit={(e) => { e.preventDefault(); void submit(); }}
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-[#486e9e] font-medium">Pay from</span>
            <select
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
              className="bg-[#0d1e35] border border-white/10 rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:border-[#5b96f1]/50"
            >
              {payFrom.map((acc) => (
                <option key={acc.id} value={acc.id}>{acc.name} · {money(acc.balance)}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-[#486e9e] font-medium">Amount ({account.currency})</span>
            <input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:border-[#5b96f1]/50 tabular-nums"
            />
          </label>
          {error && <p className="text-[12px] text-[#ef4444]">{error}</p>}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPaying(false)}
              className="flex-1 py-2.5 rounded-lg border border-white/10 text-[#486e9e] hover:text-white text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canPay}
              className="flex-1 py-2.5 rounded-lg bg-[#22c55e] hover:bg-[#16a34a] disabled:opacity-40 text-white text-sm font-medium"
            >
              {busy ? 'Saving…' : 'Pay'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

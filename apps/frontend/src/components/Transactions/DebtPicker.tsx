import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchAccounts } from '../../api/accountService';
import { listDebtTypes, debtTypeLabel, type DebtType } from '../../api/debtTypeService';
import type { DebtChoice } from '../../api/transactionService';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { formatMoney } from '../../lib/currency';
import type { AccountRecord } from '../../types/accounts';

interface DebtPickerProps {
  /** 'pay': money left the bank to pay a debt back. 'borrow': money arrived as a loan. */
  side: 'pay' | 'borrow';
  /** 'debt': money you owe. 'owed': money a person owes you. 'any': both (changing a link). */
  mode?: 'debt' | 'owed' | 'any';
  selectedDebtId?: string;
  anchorRect?: DOMRect | null;
  onSelect: (choice: DebtChoice) => void;
  onClose: () => void;
}

/**
 * Picks the debt a transaction pays back or adds to, or the person who owes you money
 * (lending is an expense, being paid back an income). Money borrowed can start a new
 * debt (name and type), money lent a new "owed to me" account (name).
 */
export function DebtPicker({ side, mode = 'debt', selectedDebtId, anchorRect, onSelect, onClose }: DebtPickerProps) {
  const { currentEnvironmentId } = useEnvironment();
  const [debts, setDebts] = useState<AccountRecord[] | null>(null);
  const [types, setTypes] = useState<DebtType[]>([]);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [typeId, setTypeId] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  useEffect(() => {
    if (!currentEnvironmentId) return;
    fetchAccounts(currentEnvironmentId)
      .then((all) => setDebts(all.filter((a) =>
        (mode !== 'owed' && a.accountCategory === 'LOANS') || (mode !== 'debt' && a.accountCategory === 'RECEIVABLES'))))
      .catch(() => setDebts([]));
    if (side === 'borrow' && mode === 'debt') {
      listDebtTypes(currentEnvironmentId)
        .then((list) => { setTypes(list); setTypeId((current) => current || list[0]?.id || ''); })
        .catch(() => {});
    }
  }, [currentEnvironmentId, side, mode]);

  useEffect(() => {
    if (isMobile) return;
    const handle = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const timer = setTimeout(() => document.addEventListener('mousedown', handle), 10);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handle);
    };
  }, [onClose, isMobile]);

  const notCounted = side === 'pay' ? 'It no longer counts as spending.' : 'It no longer counts as income.';
  // Asked about what already happened: the money has moved, this only says what it was.
  const title = mode === 'any' ? 'Change link'
    : mode === 'owed' ? (side === 'pay' ? 'Who did you lend to?' : 'Who paid you back?')
    : (side === 'pay' ? 'Which debt did you pay back?' : 'Who did you borrow from?');
  const hint = mode === 'any' ? notCounted
    : mode === 'owed'
      ? (side === 'pay' ? `They owe you this amount. ${notCounted}` : `What they owe you goes down by this amount. ${notCounted}`)
      : (side === 'pay' ? `The debt goes down by this amount. ${notCounted}` : `The debt goes up by this amount. ${notCounted}`);
  // Someone new can be added where the link starts: money borrowed (a debt) or lent (owed to you).
  const canCreate = (mode === 'debt' && side === 'borrow') || (mode === 'owed' && side === 'pay');
  const emptyText = mode === 'owed' ? 'Nobody owes you money yet.' : 'No debts yet. Add one on the Accounts page.';

  const content = (
    <>
      <div className="px-4 py-2.5 border-b border-white/5 text-[11px] text-[#7fb2ff] shrink-0">{hint}</div>
      <div className="flex-1 overflow-y-auto no-scrollbar">
        <div className="flex flex-col gap-0.5 p-1.5">
          {debts === null && <div className="px-3 py-6 text-center text-[12px] text-[#486e9e]">Loading…</div>}
          {debts?.map((debt) => {
            const selected = debt.id === selectedDebtId;
            return (
              <button
                key={debt.id}
                type="button"
                onClick={() => onSelect({ debtAccountId: debt.id })}
                className={`flex items-center gap-3 px-3 h-12 rounded-xl text-left w-full border ${selected ? 'bg-[#5b96f1]/14 border-[#5b96f1]/30' : 'hover:bg-white/5 border-transparent'}`}
              >
                <div className={`w-7 h-7 rounded-lg ${debt.accountCategory === 'RECEIVABLES' ? 'bg-green-500/15' : 'bg-orange-500/15'} flex items-center justify-center shrink-0 text-[14px]`}>
                  {debt.accountCategory === 'RECEIVABLES' ? '💸' : debt.debtTypeEmoji || '🤝'}
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="text-[13px] font-semibold text-white truncate">{debt.name}</span>
                  <span className="text-[10px] text-[#486e9e]">
                    {debt.accountCategory === 'RECEIVABLES'
                      ? (debt.balance > 0 ? `Owes you ${formatMoney(debt.balance, debt.currency)}` : 'Settled')
                      : (debt.balance < 0 ? `You owe ${formatMoney(Math.abs(debt.balance), debt.currency)}` : 'Paid off')}
                  </span>
                </div>
                {selected && <span className="material-symbols-outlined text-[15px] text-[#7fb2ff] shrink-0">check_circle</span>}
              </button>
            );
          })}
          {debts?.length === 0 && !canCreate && (
            <div className="px-3 py-6 text-center text-[12px] text-[#486e9e]">{emptyText}</div>
          )}
          {canCreate && !creating && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="flex items-center gap-3 px-3 h-12 rounded-xl text-left w-full hover:bg-white/5 border border-dashed border-white/10 mt-1"
            >
              <div className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[16px] text-[#7fb2ff]">add</span>
              </div>
              <span className="text-[13px] font-semibold text-white">{mode === 'owed' ? 'New person' : 'New debt'}</span>
            </button>
          )}
          {canCreate && creating && (
            <form
              className="flex flex-col gap-2 p-2 mt-1 rounded-xl border border-white/10"
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = name.trim();
                if (!trimmed) return;
                onSelect(mode === 'owed'
                  ? { newDebtName: trimmed, owedToMe: true }
                  : { newDebtName: trimmed, ...(typeId ? { debtTypeId: typeId } : {}) });
              }}
            >
              <input
                aria-label={mode === 'owed' ? 'Who owes you' : 'Debt name'}
                autoFocus
                placeholder={mode === 'owed' ? 'e.g. Laura owes me' : 'e.g. Laura'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-[13px] text-white outline-none placeholder:text-[#486e9e]"
              />
              {mode === 'debt' && types.length > 0 && (
                <select
                  aria-label="Debt type"
                  value={typeId}
                  onChange={(e) => setTypeId(e.target.value)}
                  className="h-10 px-2 rounded-lg bg-white/5 border border-white/10 text-[13px] text-white outline-none"
                >
                  {types.map((t) => <option key={t.id} value={t.id}>{debtTypeLabel(t)}</option>)}
                </select>
              )}
              <button
                type="submit"
                disabled={!name.trim()}
                className="h-10 rounded-lg bg-[#5b96f1] text-white text-[13px] font-bold disabled:opacity-40"
              >
                {mode === 'owed' ? 'Add person' : 'Create debt'}
              </button>
            </form>
          )}
        </div>
      </div>
    </>
  );

  if (isMobile) {
    return createPortal(
      <div className="fixed inset-0 z-[9999]" onClick={onClose}>
        <div className="absolute inset-0 bg-black/55" />
        <div
          ref={ref}
          className="absolute left-0 right-0 bottom-0 rounded-t-2xl border-t border-dark-neutral-border bg-dark-neutral-surface shadow-[0_-24px_60px_rgba(0,0,0,0.8)] flex flex-col"
          style={{ maxHeight: '70vh', paddingBottom: 'env(safe-area-inset-bottom)' }}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex justify-center pt-3 pb-1 shrink-0">
            <div className="w-9 h-1 rounded-full bg-white/20" />
          </div>
          <div className="flex items-center justify-between h-12 px-4 border-b border-white/5 shrink-0">
            <span className="text-[13px] font-bold text-white">{title}</span>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="w-10 h-10 rounded-full border border-white/10 bg-white/[0.03] text-white/60 flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[16px] leading-none">close</span>
            </button>
          </div>
          {content}
        </div>
      </div>,
      document.body,
    );
  }

  if (!anchorRect) return null;
  const dropUp = window.innerHeight - anchorRect.bottom < 320;
  return createPortal(
    <div
      ref={ref}
      className="fixed z-[9999] w-80 rounded-xl border border-dark-neutral-border bg-dark-neutral-surface shadow-[0_16px_48px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden"
      style={{
        top: dropUp ? undefined : anchorRect.bottom + 6,
        bottom: dropUp ? window.innerHeight - anchorRect.top + 6 : undefined,
        left: Math.max(8, Math.min(anchorRect.left, window.innerWidth - 328)),
        maxHeight: '22rem',
      }}
    >
      <div className="px-4 h-10 flex items-center text-[13px] font-bold text-white border-b border-white/5 shrink-0">{title}</div>
      {content}
    </div>,
    document.body,
  );
}

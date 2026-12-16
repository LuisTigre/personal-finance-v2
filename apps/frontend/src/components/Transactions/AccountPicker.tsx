import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { fetchAccounts } from '../../api/accountService';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { BankMark, findInstitution, useBankCatalog } from '../../lib/bankInstitutions';
import type { AccountRecord } from '../../types/accounts';
import { isMoneyAccount } from '../../lib/moneyAccounts';

interface AccountPickerProps {
  onSelect: (account: { id: string; name: string; provider?: string }) => void;
  onClose: () => void;
  anchorRect?: DOMRect | null;
  selectedAccountId?: string;
  note?: string;
  /** Sheet title on phones. */
  title?: string;
  /** An account not to offer, e.g. the other side of a transfer. */
  excludeId?: string;
}

export function AccountPicker({ onSelect, onClose, anchorRect, selectedAccountId, note, title = 'Change account', excludeId }: AccountPickerProps) {
  const { currentEnvironmentId } = useEnvironment();
  const banks = useBankCatalog();
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!currentEnvironmentId) return;
    fetchAccounts(currentEnvironmentId).then(setAccounts).catch(() => {});
  }, [currentEnvironmentId]);

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  useEffect(() => {
    if (isMobile) return;
    const handle = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const handleScroll = () => onClose();
    setTimeout(() => {
      document.addEventListener('mousedown', handle);
      window.addEventListener('scroll', handleScroll, true);
      inputRef.current?.focus();
    }, 10);
    return () => {
      document.removeEventListener('mousedown', handle);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [onClose, isMobile]);

  const query = searchTerm.trim().toLowerCase();
  // Only accounts money really moves through: never a debt or money owed to you.
  const filtered = accounts.filter((a) =>
    isMoneyAccount(a) && a.id !== excludeId && (!query || a.name.toLowerCase().includes(query))
  );

  const listContent = (
    <>
      {/* Search */}
      <div className="flex items-center gap-2 px-3.5 h-11 border-b border-white/5 shrink-0">
        <span className="material-symbols-outlined text-[18px] text-[#486e9e]">search</span>
        <input
          ref={inputRef}
          type="text"
          placeholder="Search accounts..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="bg-transparent border-none outline-none text-[13px] text-white w-full placeholder:text-[#486e9e]"
        />
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto no-scrollbar">
        <div className="flex flex-col gap-0.5 p-1.5">
          {filtered.map((a) => {
            const institution = findInstitution(banks, a.provider, a.bankId);
            const isSelected = a.id === selectedAccountId;
            return (
              <button
                key={a.id}
                onClick={() => onSelect({ id: a.id, name: a.name, provider: a.provider })}
                className={`flex items-center gap-3 px-3 h-11 rounded-xl transition-all text-left w-full group/item ${
                  isSelected
                    ? 'bg-[#5b96f1]/14 border border-[#5b96f1]/30'
                    : 'hover:bg-white/5 border border-transparent'
                }`}
              >
                {institution ? (
                  <BankMark institutionId={institution.id} compact />
                ) : (
                  <div className="w-6 h-6 rounded-md bg-white/10 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[14px] text-[#486e9e]">account_balance</span>
                  </div>
                )}
                {/* One line per account: the number sits at the right, so no row grows taller. */}
                <span className="min-w-0 flex-1 text-[13px] font-semibold text-white truncate">{a.name}</span>
                {a.maskedNumber && (
                  <span className="shrink-0 text-[12px] font-medium text-[#7d8590] tabular-nums whitespace-nowrap">•••• {a.maskedNumber}</span>
                )}
                {isSelected && (
                  <span className="material-symbols-outlined text-[15px] text-[#7fb2ff] shrink-0">check_circle</span>
                )}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="px-3 py-6 text-center text-[12px] text-[#486e9e]">No accounts found</div>
          )}
        </div>
      </div>
    </>
  );

  // ── Mobile: bottom sheet ──
  if (isMobile) {
    return createPortal(
      <div className="fixed inset-0 z-[9999]" onClick={onClose}>
        <div
          ref={ref}
          className="absolute left-0 right-0 bottom-0 rounded-t-2xl border-t border-dark-neutral-border bg-dark-neutral-surface shadow-[0_-24px_60px_rgba(0,0,0,0.8)] flex flex-col"
          style={{ maxHeight: '60vh' }}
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
              onClick={onClose}
              className="w-10 h-10 rounded-full border border-white/10 bg-white/[0.03] text-white/60 flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[16px] leading-none">close</span>
            </button>
          </div>
          {note && (
            <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/5 bg-[#5b96f1]/5 shrink-0">
              <span className="material-symbols-outlined text-[14px] text-[#5b96f1]">info</span>
              <span className="text-[11px] font-semibold text-[#7fb2ff]">{note}</span>
            </div>
          )}
          {listContent}
        </div>
      </div>,
      document.body
    );
  }

  // ── Desktop: anchored dropdown ──
  if (!anchorRect) return null;

  const spaceBelow = window.innerHeight - anchorRect.bottom;
  const dropUp = spaceBelow < 280;

  return createPortal(
    <div
      ref={ref}
      className="fixed z-[9999] w-72 rounded-xl border border-dark-neutral-border bg-dark-neutral-surface shadow-[0_16px_48px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100"
      style={{
        top: dropUp ? undefined : anchorRect.bottom + 6,
        bottom: dropUp ? window.innerHeight - anchorRect.top + 6 : undefined,
        left: Math.max(8, Math.min(anchorRect.left, window.innerWidth - 292)),
        maxHeight: '18rem',
      }}
    >
      {note && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-white/5 bg-[#5b96f1]/5 shrink-0">
          <span className="material-symbols-outlined text-[13px] text-[#5b96f1]">info</span>
          <span className="text-[11px] font-semibold text-[#7fb2ff]">{note}</span>
        </div>
      )}
      {listContent}
    </div>,
    document.body
  );
}

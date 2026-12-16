import { BankMark, findInstitution, useBankCatalog } from '../../lib/bankInstitutions';
import type { AccountRecord } from '../../types/accounts';

/** An account choice in the form: the bank's logo and name; tapping opens the app's account picker. */
export default function AccountField({ label, account, loading, empty, onOpen }: {
  label: string;
  account?: AccountRecord;
  loading: boolean;
  empty: boolean;
  onOpen: (anchor: DOMRect) => void;
}) {
  const banks = useBankCatalog();
  const institution = account ? findInstitution(banks, account.provider, account.bankId) : undefined;
  return (
    <>
      <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">{label}</label>
      <button
        type="button"
        aria-label={label}
        disabled={loading || empty}
        onClick={(e) => onOpen(e.currentTarget.getBoundingClientRect())}
        className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl px-3 flex items-center gap-3 text-left text-[16px] text-white focus:outline-none focus:border-[#5b96f1] transition-all disabled:opacity-60"
      >
        {account ? (
          <>
            {institution ? (
              <BankMark institutionId={institution.id} compact />
            ) : (
              <span className="w-6 h-6 rounded-md bg-white/10 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[14px] text-[#486e9e]">account_balance</span>
              </span>
            )}
            <span className="min-w-0 flex-1 truncate">
              {account.name}
              {account.maskedNumber && <span className="text-[#7d8590] tabular-nums"> •••• {account.maskedNumber}</span>}
            </span>
          </>
        ) : (
          <span className="flex-1 text-white/40">{loading ? 'Loading accounts…' : empty ? 'No bank accounts yet' : 'Choose an account'}</span>
        )}
        <span className="material-symbols-outlined text-[18px] text-[#486e9e] shrink-0">expand_more</span>
      </button>
    </>
  );
}

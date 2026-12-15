import React from 'react';
import type { AccountRecord } from '../../types/accounts';
import { formatMoney } from '../../lib/currency';
import { BankMark, findInstitution, useBankCatalog } from '../../lib/bankInstitutions';
import EditIcon from '../Shared/EditIcon';

const TYPE_LABEL: Record<AccountRecord['accountType'], string> = {
  CHECKING: 'Checking',
  SAVINGS: 'Savings',
  CREDIT_CARD: 'Card',
  INVESTMENT: 'Investment',
  LOAN: 'Debt',
  RECEIVABLE: 'Owed to me',
};

const TYPE_VISUAL: Record<AccountRecord['accountType'], { icon: string; accent: string }> = {
  CHECKING: { icon: 'account_balance', accent: '#5b96f1' },
  SAVINGS: { icon: 'savings', accent: '#22c55e' },
  CREDIT_CARD: { icon: 'credit_card', accent: '#ef4444' },
  INVESTMENT: { icon: 'trending_up', accent: '#a78bfa' },
  LOAN: { icon: 'handshake', accent: '#f97316' },
  RECEIVABLE: { icon: 'volunteer_activism', accent: '#22c55e' },
};

function registeredDay(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date);
}

interface AccountListItemProps {
  account: AccountRecord;
  isSelected: boolean;
  onClick: () => void;
  onEdit: (e: React.MouseEvent) => void;
  /** This account is being edited: the pencil shows ✓, and tapping it saves. */
  editing?: boolean;
}

export default function AccountListItem({ account, isSelected, onClick, onEdit, editing = false }: AccountListItemProps) {
  const banks = useBankCatalog();
  const institution = findInstitution(banks, account.provider, account.bankId);
  const type = TYPE_VISUAL[account.accountType];
  const accent = institution?.brandColor || type.accent;
  const bankName = institution?.displayName;
  // A debt shows its debt type ("🤝 Personal") in place of the generic "Debt".
  const typeLabel = account.debtTypeName
    ? [account.debtTypeEmoji, account.debtTypeName].filter(Boolean).join(' ')
    : TYPE_LABEL[account.accountType];
  const meta = [bankName || (account.provider ? 'Linked' : 'Manual'), typeLabel, registeredDay(account.createdAt)]
    .filter(Boolean)
    .join(' · ');
  const up = account.trend === 'up';
  const negative = account.balance < 0;
  // The change since the start of the range, in money: a percentage is meaningless from a near-zero start.
  const change = account.changeAmount ?? 0;
  const showChange = Math.abs(change) >= 0.005;

  return (
    <div
      onClick={onClick}
      className={`group flex items-center gap-3 mx-3 md:mx-6 mb-2 px-3 py-3 md:px-4 rounded-2xl cursor-pointer transition-colors border ${
        isSelected
          ? 'bg-[#13233d] border-[#5b96f1]/40'
          : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.05] hover:border-white/10'
      }`}
    >
      <div
        className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center overflow-hidden"
        style={{ background: `${accent}22`, color: accent }}
      >
        {institution ? (
          <BankMark institutionId={institution.id} />
        ) : (
          <span className="material-symbols-outlined text-[22px]">{type.icon}</span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2 min-w-0">
          <h4 className="text-[14px] font-semibold text-white leading-tight truncate">{account.name}</h4>
          {account.maskedNumber && (
            <span className="text-[11px] text-[#6b7c94] tabular-nums shrink-0">··{account.maskedNumber}</span>
          )}
        </div>
        <p className="mt-0.5 text-[11px] text-[#6b7c94] truncate">{meta}</p>
      </div>

      <div className="hidden md:block w-20 h-7 opacity-70 shrink-0">
        <svg className="w-full h-full overflow-visible" viewBox="0 0 100 40" preserveAspectRatio="none">
          <path
            d={account.sparklinePath}
            fill="none"
            stroke={up ? '#22c55e' : '#ef4444'}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className="flex flex-col items-end shrink-0 min-w-[4.5rem]">
        <span className={`text-[14px] font-extrabold tabular-nums leading-tight ${negative ? 'text-[#ef4444]' : 'text-white'}`}>
          {formatMoney(account.balance, account.currency)}
        </span>
        {showChange ? (
          <span className={`mt-0.5 text-[10px] font-semibold tabular-nums ${change > 0 ? 'text-[#22c55e]' : 'text-[#ef4444]'}`}>
            {change > 0 ? '+' : '−'}{formatMoney(Math.abs(change), account.currency)}
          </span>
        ) : (
          <span className="mt-0.5 text-[10px] text-[#3d4d63]">—</span>
        )}
      </div>

      <button
        onClick={onEdit}
        className={`p-1 rounded transition-opacity ${editing ? 'text-[#5b96f1] bg-[#5b96f1]/15' : 'text-[#3d4d63] hover:text-[#5b96f1] md:opacity-0 md:group-hover:opacity-100'}`}
        title={editing ? 'Save account' : 'Edit account'}
        aria-label={editing ? 'Save account' : 'Edit account'}
      >
        {editing ? <span className="material-symbols-outlined text-[16px] leading-none block">check</span> : <EditIcon size={16} />}
      </button>
    </div>
  );
}

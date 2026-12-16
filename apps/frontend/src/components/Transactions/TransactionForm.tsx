import { useEffect, useMemo, useRef, useState } from 'react';
import {
  flattenCategoryOptions,
  getCategoryDisplayLabel,
  type CategoryOption,
} from '../../lib/categoryOptions';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { useAuth } from '../../contexts/AuthContext';
import { fetchAccounts } from '../../api/accountService';
import categoryService from '../../api/categoryService';
import type { Category } from '../../api/categoryService';
import type { AccountRecord } from '../../types/accounts';
import type { CreateTransactionPayload } from '../../api/transactionService';
import { getCurrencySymbol } from '../../lib/currency';
import { isMoneyAccount } from '../../lib/moneyAccounts';
import { BankMark, findInstitution, useBankCatalog } from '../../lib/bankInstitutions';
import { AccountPicker } from './AccountPicker';

interface TransactionFormValue extends CreateTransactionPayload {
  accountName: string;
  categoryLabel: string;
  categoryEmoji: string;
  categoryClass: string;
}

interface TransactionFormProps {
  onSave: (data: TransactionFormValue) => void | Promise<void>;
  onCancel: () => void;
}

export default function TransactionForm({ onSave, onCancel }: TransactionFormProps) {
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const baseCurrencyCode = currentEnvironment?.baseCurrency || 'PLN';
  const { isAuthenticated, loading: authLoading } = useAuth();

  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [transactionType, setTransactionType] = useState<'EXPENSE' | 'INCOME' | 'TRANSFER'>('EXPENSE');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  const [rawCategories, setRawCategories] = useState<Category[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);

  const [loadingOptions, setLoadingOptions] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [category, setCategory] = useState<CategoryOption | null>(null);
  const [categorySearch, setCategorySearch] = useState('');
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);

  const [accountId, setAccountId] = useState('');
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');

  const categoryRef = useRef<HTMLDivElement>(null);
  const [accountPicker, setAccountPicker] = useState<{ field: 'account' | 'from' | 'to'; anchor: DOMRect } | null>(null);

  const isIncome = transactionType === 'INCOME';
  const isTransfer = transactionType === 'TRANSFER';

  const activeCurrency = isTransfer
    ? accounts.find((a) => a.id === fromAccountId)?.currency
    : accounts.find((a) => a.id === accountId)?.currency;
  const resolvedCurrency = activeCurrency || baseCurrencyCode;
  const currencySymbol = getCurrencySymbol(resolvedCurrency);

  useEffect(() => {
    let isMounted = true;

    async function loadOptions() {
      if (authLoading) {
        return;
      }

      if (!isAuthenticated) {
        if (!isMounted) {
          return;
        }
        setAccounts([]);
        setCategories([]);
        setAccountId('');
        setFromAccountId('');
        setToAccountId('');
        setCategory(null);
        setCategorySearch('');
        setSubmitError('Sign in to load your bank accounts and categories.');
        return;
      }

      if (!currentEnvironmentId) {
        if (!isMounted) {
          return;
        }
        setAccounts([]);
        setCategories([]);
        setAccountId('');
        setFromAccountId('');
        setToAccountId('');
        setCategory(null);
        setCategorySearch('');
        return;
      }

      setLoadingOptions(true);
      setSubmitError(null);

      try {
        const [accountItems, categoryItems] = await Promise.all([
          fetchAccounts(currentEnvironmentId),
          categoryService.listCategories(currentEnvironmentId),
        ]);

        if (!isMounted) {
          return;
        }

        const typeFilter = transactionType === 'INCOME' ? 'INCOME' : 'EXPENSE';
        const nextCategories = flattenCategoryOptions(categoryItems.filter((c) => c.type === typeFilter));

        setRawCategories(categoryItems);
        // A transaction is recorded on a real account; a debt is linked afterwards.
        const moneyAccounts = accountItems.filter(isMoneyAccount);
        setAccounts(moneyAccounts);
        setCategories(nextCategories);

        const keep = (id: string) => (moneyAccounts.some((a) => a.id === id) ? id : '');
        setAccountId((previous) => keep(previous) || moneyAccounts[0]?.id || '');
        setFromAccountId((previous) => keep(previous) || moneyAccounts[0]?.id || '');
        setToAccountId((previous) => keep(previous) || moneyAccounts[1]?.id || '');

        setCategory((previous) => previous || nextCategories[0] || null);
        setCategorySearch((previous) => previous || (nextCategories[0] ? getCategoryDisplayLabel(nextCategories[0]) : ''));
      } catch (error) {
        if (!isMounted) {
          return;
        }
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status === 401) {
          setSubmitError('Your session expired. Sign in again to load accounts and categories.');
          return;
        }
        console.error('Failed to load transaction form options:', error);
        setSubmitError('Unable to load accounts and categories for this workspace.');
      } finally {
        if (isMounted) {
          setLoadingOptions(false);
        }
      }
    }

    void loadOptions();

    return () => {
      isMounted = false;
    };
  }, [authLoading, isAuthenticated, currentEnvironmentId, transactionType]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!categoryRef.current) return;
      if (!categoryRef.current.contains(event.target as Node)) {
        setIsCategoryOpen(false);
        setCategorySearch(category ? getCategoryDisplayLabel(category) : '');
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [category]);

  useEffect(() => {
    const typeFilter = transactionType === 'INCOME' ? 'INCOME' : 'EXPENSE';
    const nextCategories = flattenCategoryOptions(rawCategories.filter((c) => c.type === typeFilter));
    setCategories(nextCategories);
    setCategory(nextCategories[0] || null);
    setCategorySearch(nextCategories[0] ? getCategoryDisplayLabel(nextCategories[0]) : '');
  }, [transactionType, rawCategories]);

  const filteredCategories = useMemo(() => {
    const query = categorySearch.trim().toLowerCase();
    const selectedLabel = category ? getCategoryDisplayLabel(category).toLowerCase() : '';

    if (!query || query === selectedLabel) {
      return categories.slice(0, 12);
    }

    return categories
      .filter((option) => {
        const full = getCategoryDisplayLabel(option).toLowerCase();
        return (
          option.label.toLowerCase().includes(query) ||
          (option.parentLabel?.toLowerCase().includes(query) ?? false) ||
          full.includes(query)
        );
      })
      .slice(0, 12);
  }, [categorySearch, categories, category]);

  const selectCategory = (next: CategoryOption) => {
    setCategory(next);
    setCategorySearch(getCategoryDisplayLabel(next));
    setIsCategoryOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setSubmitError('Enter a valid amount greater than zero.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      if (isTransfer) {
        if (!fromAccountId || !toAccountId) {
          setSubmitError('Select source and destination accounts before saving.');
          return;
        }
        if (fromAccountId === toAccountId) {
          setSubmitError('Source and destination accounts must be different.');
          return;
        }

        const fromAccount = accounts.find((item) => item.id === fromAccountId);
        const toAccount = accounts.find((item) => item.id === toAccountId);
        if (!fromAccount || !toAccount) {
          setSubmitError('Select valid source and destination accounts before saving.');
          return;
        }

        await onSave({
          fromAccountId,
          toAccountId,
          amount: parsedAmount,
          currency: fromAccount.currency,
          merchant: '',
          accountName: `${fromAccount.name} -> ${toAccount.name}`,
          categoryId: undefined,
          categoryLabel: 'Transfer',
          categoryEmoji: '🔄',
          categoryClass: 'bg-white/[0.05] text-white/80',
          transactionDate: new Date(`${date}T12:00:00`).toISOString(),
          type: 'TRANSFER',
        });
      } else {
        if (!category || !accountId) {
          setSubmitError('Select a real bank account and category before saving.');
          return;
        }

        const selectedAccount = accounts.find((item) => item.id === accountId);
        if (!selectedAccount) {
          setSubmitError('Select a valid bank account before saving.');
          return;
        }

        await onSave({
          accountId,
          accountName: selectedAccount.name,
          amount: parsedAmount,
          categoryId: category.id,
          categoryLabel: getCategoryDisplayLabel(category),
          categoryEmoji: category.emoji,
          categoryClass: category.cls,
          currency: selectedAccount.currency,
          merchant: merchant.trim() || undefined,
          description: description.trim() || undefined,
          transactionDate: new Date(`${date}T12:00:00`).toISOString(),
          type: isIncome ? 'INCOME' : 'EXPENSE',
        });
      }
    } catch (error) {
      console.error('Failed to save transaction:', error);
      setSubmitError('Unable to create this transaction right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 md:space-y-6">
      <div className="space-y-3.5 md:space-y-4">
        {!isTransfer && (
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">
              {isIncome ? 'Source / Description' : 'Description'}
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isIncome ? 'e.g. Q1 bonus, invoice #42' : 'e.g. Rolls Snack, Deposit for trip, Rent'}
              className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl px-4 text-[16px] text-white placeholder-white/20 focus:outline-none focus:border-[#5b96f1] transition-all"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Amount</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 font-bold">{currencySymbol}</span>
              <input
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl pl-8 pr-4 text-[16px] text-white placeholder-white/20 focus:outline-none focus:border-[#5b96f1] transition-all tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Type</label>
            <div className="grid grid-cols-3 gap-1 bg-white/[0.03] border border-white/10 rounded-xl p-1 min-h-[50px]">
              <button
                type="button"
                onClick={() => setTransactionType('EXPENSE')}
                className={`h-10 rounded-lg text-[10px] md:text-[11px] font-extrabold uppercase tracking-wide transition-all ${transactionType === 'EXPENSE' ? 'bg-white/10 text-white' : 'text-[#486e9e] hover:text-white'}`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => setTransactionType('INCOME')}
                className={`h-10 rounded-lg text-[10px] md:text-[11px] font-extrabold uppercase tracking-wide transition-all ${transactionType === 'INCOME' ? 'bg-[#22c55e] text-black' : 'text-[#486e9e] hover:text-white'}`}
              >
                Income
              </button>
              <button
                type="button"
                onClick={() => setTransactionType('TRANSFER')}
                className={`h-10 rounded-lg text-[10px] md:text-[11px] font-extrabold uppercase tracking-wide transition-all ${transactionType === 'TRANSFER' ? 'bg-[#5b96f1] text-white' : 'text-[#486e9e] hover:text-white'}`}
              >
                Transfer
              </button>
            </div>
          </div>
        </div>

        <div className={`grid gap-3 md:gap-4 ${isTransfer ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl px-4 text-[16px] text-white focus:outline-none focus:border-[#5b96f1] transition-all [color-scheme:dark]"
            />
          </div>

          {!isTransfer && (
            <div className="space-y-1.5">
              <AccountField
                label="Account"
                account={accounts.find((a) => a.id === accountId)}
                loading={loadingOptions}
                empty={accounts.length === 0}
                onOpen={(anchor) => setAccountPicker({ field: 'account', anchor })}
              />
            </div>
          )}
        </div>

        {isTransfer && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
            <div className="space-y-1.5">
              <AccountField
                label="From account"
                account={accounts.find((a) => a.id === fromAccountId)}
                loading={loadingOptions}
                empty={accounts.length === 0}
                onOpen={(anchor) => setAccountPicker({ field: 'from', anchor })}
              />
            </div>

            <div className="space-y-1.5">
              <AccountField
                label="To account"
                account={accounts.find((a) => a.id === toAccountId)}
                loading={loadingOptions}
                empty={accounts.length === 0}
                onOpen={(anchor) => setAccountPicker({ field: 'to', anchor })}
              />
            </div>
          </div>
        )}

        {!isTransfer && (
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Merchant <span className="normal-case font-semibold opacity-50">(optional)</span></label>
            <input
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="e.g. Zabka, Biedronka, Apple Store"
              className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-xl px-4 text-[16px] text-white placeholder-white/20 focus:outline-none focus:border-[#5b96f1] transition-all"
            />
          </div>
        )}

        {!isTransfer && (
          <div className="space-y-1.5 pt-2">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Category</label>
            <div ref={categoryRef} className="relative">
              <div className="flex items-center gap-2 px-3 h-12 bg-white/[0.03] border border-white/10 rounded-xl">
                <span className="material-symbols-outlined text-[17px] text-[#486e9e]">search</span>
                <input
                  type="text"
                  value={categorySearch}
                  disabled={loadingOptions || categories.length === 0}
                  onFocus={() => setIsCategoryOpen(true)}
                  onChange={(e) => {
                    setCategorySearch(e.target.value);
                    if (!isCategoryOpen) setIsCategoryOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && filteredCategories.length > 0) {
                      e.preventDefault();
                      selectCategory(filteredCategories[0]);
                    }
                    if (e.key === 'Escape') {
                      setIsCategoryOpen(false);
                      setCategorySearch(category ? getCategoryDisplayLabel(category) : '');
                    }
                  }}
                  placeholder="Type e.g. Gro to find Food > Groceries"
                  className="bg-transparent border-none outline-none text-[14px] text-white w-full placeholder:text-white/25"
                />
                <span className="text-[14px]">{category?.emoji || '🏦'}</span>
              </div>

              {isCategoryOpen && categories.length > 0 && (
                <div className="absolute mt-2 w-full z-20 bg-dark-neutral-surface border border-dark-neutral-border rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden">
                  <div className="max-h-56 overflow-y-auto no-scrollbar p-1.5">
                    {filteredCategories.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => selectCategory(option)}
                        className={`w-full flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-left transition-all ${category?.id === option.id ? 'bg-white/10' : 'hover:bg-white/5'}`}
                      >
                        <span className="text-[15px] shrink-0">{option.emoji}</span>
                        <span className="text-[12px] text-white/80 truncate">{getCategoryDisplayLabel(option)}</span>
                      </button>
                    ))}
                    {filteredCategories.length === 0 && (
                      <div className="px-2.5 py-3 text-[12px] text-white/35">No matching categories</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {submitError && (
        <div className="rounded-xl border border-[#ef4444]/20 bg-[#ef4444]/10 px-4 py-3 text-[11px] font-semibold text-[#ffb4b4]">
          {submitError}
        </div>
      )}

      <div className="pt-2 md:pt-4 flex gap-2.5 md:gap-3 sticky bottom-0 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--dark-neutral-surface)_0%,transparent)_0%,color-mix(in_srgb,var(--dark-neutral-surface)_96%,transparent)_30%,var(--dark-neutral-surface)_100%)] pb-1.5 md:pb-0">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 h-12 md:h-[56px] rounded-2xl bg-white/5 hover:bg-white/10 text-white font-extrabold tracking-tight transition-all"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={
            isSubmitting ||
            loadingOptions ||
            (!isTransfer && (!accountId || !category)) ||
            (isTransfer && (!fromAccountId || !toAccountId))
          }
          className="flex-[1.35] h-12 md:h-[56px] px-6 md:px-8 rounded-2xl bg-[#5b96f1] hover:bg-[#6da2f3] text-white font-extrabold tracking-tight shadow-[0_10px_20px_rgba(91,150,241,0.2)] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Adding...' : isTransfer ? 'Add Transfer' : 'Add Transaction'}
        </button>
      </div>
    {accountPicker && (
          <AccountPicker
            anchorRect={accountPicker.anchor}
            title={accountPicker.field === 'from' ? 'From account' : accountPicker.field === 'to' ? 'To account' : 'Account'}
            selectedAccountId={accountPicker.field === 'from' ? fromAccountId : accountPicker.field === 'to' ? toAccountId : accountId}
            excludeId={accountPicker.field === 'from' ? toAccountId : accountPicker.field === 'to' ? fromAccountId : undefined}
            onClose={() => setAccountPicker(null)}
            onSelect={({ id }) => {
              if (accountPicker.field === 'from') setFromAccountId(id);
              else if (accountPicker.field === 'to') setToAccountId(id);
              else setAccountId(id);
              setAccountPicker(null);
            }}
          />
        )}
      </form>
  );
}

/** An account choice in the form: the bank's logo and name; tapping opens the app's account picker. */
function AccountField({ label, account, loading, empty, onOpen }: {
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

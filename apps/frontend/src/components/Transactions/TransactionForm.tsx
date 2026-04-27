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
import type { AccountRecord } from '../../types/accounts';
import type { CreateTransactionPayload } from '../../api/transactionService';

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
  const { currentEnvironmentId } = useEnvironment();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [isIncome, setIsIncome] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [category, setCategory] = useState<CategoryOption | null>(null);
  const [categorySearch, setCategorySearch] = useState('');
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [accountId, setAccountId] = useState('');
  const categoryRef = useRef<HTMLDivElement>(null);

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

        const nextCategories = flattenCategoryOptions(categoryItems);
        setAccounts(accountItems);
        setCategories(nextCategories);
        setAccountId((previous) => previous || accountItems[0]?.id || '');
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
  }, [authLoading, isAuthenticated, currentEnvironmentId]);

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

  const filteredCategories = useMemo(() => {
    const query = categorySearch.trim().toLowerCase();
    const selectedLabel = category ? getCategoryDisplayLabel(category).toLowerCase() : '';

    if (!query || query === selectedLabel) {
      return categories.slice(0, 12);
    }

    return categories.filter((option) => {
      const full = getCategoryDisplayLabel(option).toLowerCase();
      return (
        option.label.toLowerCase().includes(query) ||
        (option.parentLabel?.toLowerCase().includes(query) ?? false) ||
        full.includes(query)
      );
    }).slice(0, 12);
  }, [categorySearch, categories]);

  const selectCategory = (next: CategoryOption) => {
    setCategory(next);
    setCategorySearch(getCategoryDisplayLabel(next));
    setIsCategoryOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category || !accountId) {
      setSubmitError('Select a real bank account and category before saving.');
      return;
    }

    const selectedAccount = accounts.find((item) => item.id === accountId);
    if (!selectedAccount) {
      setSubmitError('Select a valid bank account before saving.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await onSave({
        accountId,
        accountName: selectedAccount.name,
        amount: Number(amount),
        categoryId: category.id,
        categoryLabel: getCategoryDisplayLabel(category),
        categoryEmoji: category.emoji,
        categoryClass: category.cls,
        currency: selectedAccount.currency,
        merchant,
        transactionDate: new Date(`${date}T12:00:00`).toISOString(),
        type: isIncome ? 'INCOME' : 'EXPENSE',
      });
    } catch (error) {
      console.error('Failed to save transaction:', error);
      setSubmitError('Unable to create this transaction right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        {/* Merchant Input */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Merchant</label>
          <input 
            type="text"
            required
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder="e.g. Apple Store"
            className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-[#5b96f1] transition-all"
          />
        </div>

        {/* Amount & Type */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Amount</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 font-bold">$</span>
              <input 
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-8 pr-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-[#5b96f1] transition-all tabular-nums"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Type</label>
            <div className="flex bg-white/[0.03] border border-white/10 rounded-xl p-1 h-[50px]">
              <button 
                type="button"
                onClick={() => setIsIncome(false)}
                className={`flex-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider transition-all ${!isIncome ? 'bg-white/10 text-white' : 'text-[#486e9e] hover:text-white'}`}
              >
                Expense
              </button>
              <button 
                type="button"
                onClick={() => setIsIncome(true)}
                className={`flex-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider transition-all ${isIncome ? 'bg-[#22c55e] text-black' : 'text-[#486e9e] hover:text-white'}`}
              >
                Income
              </button>
            </div>
          </div>
        </div>

        {/* Date & Account */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Date</label>
            <input 
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#5b96f1] transition-all [color-scheme:dark]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Account</label>
            <select 
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              disabled={loadingOptions || accounts.length === 0}
              className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#5b96f1] transition-all appearance-none outline-none"
            >
              {accounts.length === 0 && (
                <option value="">{loadingOptions ? 'Loading banks...' : 'No linked bank accounts'}</option>
              )}
              {accounts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.maskedNumber ? ` • ${item.maskedNumber}` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Picker (Search-First) */}
        <div className="space-y-1.5 pt-2">
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Category</label>
          <div ref={categoryRef} className="relative">
            <div className="flex items-center gap-2 px-3 h-11 bg-white/[0.03] border border-white/10 rounded-xl">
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
                className="bg-transparent border-none outline-none text-[13px] text-white w-full placeholder:text-white/25"
              />
              <span className="text-[14px]">{category?.emoji || '🏦'}</span>
            </div>

            {isCategoryOpen && categories.length > 0 && (
              <div className="absolute mt-2 w-full z-20 bg-[#0a1425] border border-white/10 rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden">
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
      </div>

      {submitError && (
        <div className="rounded-xl border border-[#ef4444]/20 bg-[#ef4444]/10 px-4 py-3 text-[11px] font-semibold text-[#ffb4b4]">
          {submitError}
        </div>
      )}

      <div className="pt-4 flex gap-3">
        <button 
          type="button"
          onClick={onCancel}
          className="flex-1 py-4 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-extrabold tracking-tight transition-all"
        >
          Cancel
        </button>
        <button 
          type="submit"
          disabled={isSubmitting || loadingOptions || !accountId || !category}
          className="flex-2 py-4 px-8 rounded-2xl bg-[#5b96f1] hover:bg-[#6da2f3] text-white font-extrabold tracking-tight shadow-[0_10px_20px_rgba(91,150,241,0.2)] transition-all"
        >
          {isSubmitting ? 'Adding...' : 'Add Transaction'}
        </button>
      </div>
    </form>
  );
}

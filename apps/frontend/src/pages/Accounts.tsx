import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BankMark, findInstitution, updateBankLogo, useBankCatalog, type BankInstitution as Institution } from '../lib/bankInstitutions';
import { normalizeLogoLink } from '../lib/logoLink';
import PanelDivider from '../components/PanelDivider';
import NetWorthChartCard from '../components/Accounts/NetWorthChartCard';
import AccountListItem from '../components/Accounts/AccountListItem';
import BankLogoField from '../components/Accounts/BankLogoField';
import AccountDetailView from '../components/Accounts/AccountDetailView';
import AccountDetailSheet from '../components/Accounts/AccountDetailSheet';
import RoundAction from '../components/Shared/RoundAction';
import EditIcon from '../components/Shared/EditIcon';
import AccountTransactionFeed from '../components/Accounts/AccountTransactionFeed';
import DebtPlanCard from '../components/Accounts/DebtPlanCard';
import type { AccountRecord, AccountTransaction, AccountSummaryData } from '../types/accounts';
import { useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { fetchAccounts, isDebtAccount } from '../api/accountService';
import {
  getTransactionDetails,
  listTransactions,
  createTransaction,
  type ApiTransactionItemResponse,
  type ApiTransactionResponse,
} from '../api/transactionService';
import api from '../api/client';
import { SUPPORTED_CURRENCIES, formatMoney, normalizeCurrency } from '../lib/currency';
import { isBalanceAdjustment, resolveCategoryEmoji } from '../lib/transactions';
import { partitionFresh, pinId, registrationTimeOf } from '../lib/listDates';
import { confirmDialog } from '../components/Shared/confirmDialog';

type RangeKey = '1W' | '1M' | '3M' | 'YTD' | '1Y' | 'ALL';

function toDayKey(value: string): string {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getRangeStartDate(range: RangeKey): Date | null {
  const now = new Date();
  const start = new Date(now);
  switch (range) {
    case '1W':
      start.setDate(now.getDate() - 6);
      return start;
    case '1M':
      start.setMonth(now.getMonth() - 1);
      return start;
    case '3M':
      start.setMonth(now.getMonth() - 3);
      return start;
    case 'YTD':
      return new Date(now.getFullYear(), 0, 1);
    case '1Y':
      start.setFullYear(now.getFullYear() - 1);
      return start;
    case 'ALL':
      return null;
    default:
      return null;
  }
}

function getMinFromSeries(values: number[]): number {
  return values.reduce((min, value) => Math.min(min, value), Number.POSITIVE_INFINITY);
}

function getMaxFromSeries(values: number[]): number {
  return values.reduce((max, value) => Math.max(max, value), Number.NEGATIVE_INFINITY);
}

/** An SVG line for the values. Lines drawn together pass one shared range, so their heights compare. */
function buildPath(values: number[], width: number, height: number, range?: { min: number; max: number }): string {
  if (values.length === 0) {
    return `M0 ${height / 2} L${width} ${height / 2}`;
  }

  const min = range ? range.min : getMinFromSeries(values);
  const max = range ? range.max : getMaxFromSeries(values);
  const spread = max - min || 1;
  const xStep = values.length > 1 ? width / (values.length - 1) : width;

  return values
    .map((value, index) => {
      const x = Number((index * xStep).toFixed(2));
      const normalized = (value - min) / spread;
      const y = Number((height - normalized * height).toFixed(2));
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
}

function percentChange(current: number, previous: number): number {
  if (previous === 0) {
    if (current === 0) return 0;
    return 100;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}

function resolveTransactionLabel(tx: ApiTransactionResponse): string {
  const merchant = tx.merchant?.trim();
  if (merchant) return merchant;

  const description = tx.description?.trim();
  if (description) return description;

  return tx.type === 'TRANSFER' ? 'Transfer' : 'Unnamed transaction';
}

/** "1 234,50" → 1234.5; null when empty or not a number. */
function parseMoney(text: string): number | null {
  const value = parseFloat(text.replace(/\s/g, '').replace(',', '.'));
  return text.trim() === '' || Number.isNaN(value) ? null : value;
}

const ACCOUNT_TYPES = [
  { id: 'credit_card', label: 'Credit Card',      sub: 'Visa, Mastercard, etc.',  icon: 'credit_card',     accent: '#ef4444', category: 'Credit cards' as const },
  { id: 'checking',    label: 'Checking Account', sub: 'Day-to-day spending',     icon: 'account_balance', accent: '#5b96f1', category: 'Depository'   as const },
  { id: 'savings',     label: 'Savings Account',  sub: 'Interest-bearing',        icon: 'savings',         accent: '#22c55e', category: 'Depository'   as const },
  { id: 'investment',  label: 'Investment',       sub: 'Brokerage, ETFs, stocks', icon: 'trending_up',     accent: '#a78bfa', category: 'Investments'  as const },
  { id: 'loan',        label: 'Debt',             sub: 'Owed to a person or a loan', icon: 'handshake',    accent: '#f97316', category: 'Debts'        as const },
];

export default function Accounts() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { setOnAddAccount } = useHeaderSetters();
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const isMobile = useMediaQuery('(max-width: 767px)');
  const selectedId = id || '';
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [freshAccountIds, setFreshAccountIds] = useState<string[]>([]);

  const setSelectedId = (newId: string) => {
    // Opening another account (or closing this one) cancels an edit in progress.
    setIsEditOpen(false);
    if (newId) {
      navigate(`/accounts/${newId}`);
    } else {
      navigate('/accounts');
    }
  };
  const [transactions, setTransactions] = useState<ApiTransactionResponse[]>([]);
  const [itemDetailsByParent, setItemDetailsByParent] = useState<Record<string, ApiTransactionItemResponse[]>>({});
  const [loading, setLoading] = useState(true);
  const [activeRange, setActiveRange] = useState<RangeKey>('1M');
  
  // Add-account modal state
  const [isInstOpen, setIsInstOpen]     = useState(false);
  const [isTypeOpen, setIsTypeOpen]     = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [pickedInst, setPickedInst]     = useState<Institution | null>(null);
  const [bankLogo, setBankLogo]         = useState('');
  const [bankLogoError, setBankLogoError] = useState<string | null>(null);
  const [manualName, setManualName]     = useState('');
  const [manualValue, setManualValue]   = useState('');
  const [manualCurrency, setManualCurrency] = useState(currentEnvironment?.baseCurrency ?? 'PLN');
  const [manualMasked, setManualMasked] = useState('');
  const [manualMonthly, setManualMonthly] = useState('');

  const categories = ['Depository', 'Credit cards', 'Investments', 'Debts'] as const;
  const institutions = useBankCatalog();

  const [pickedType, setPickedType] = useState<typeof ACCOUNT_TYPES[number] | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  // Edit modal state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editAccount, setEditAccount] = useState<AccountRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editMasked, setEditMasked] = useState('');
  const [editCurrency, setEditCurrency] = useState('PLN');
  const [editBalance, setEditBalance] = useState('');
  const [editMonthly, setEditMonthly] = useState('');
  const [editInst, setEditInst] = useState<Institution | null>(null);
  const [logoBank, setLogoBank] = useState<Institution | null>(null);

  const openEdit = (acc: AccountRecord) => {
    const inst = findInstitution(institutions, acc.provider, acc.bankId) ?? null;
    setEditAccount(acc);
    setEditName(acc.name);
    setEditMasked(acc.maskedNumber ?? '');
    // A debt is edited as the positive amount still owed.
    setEditBalance(String(acc.accountType === 'LOAN' ? -acc.balance : acc.balance));
    setEditMonthly(acc.monthlyPayment ? String(acc.monthlyPayment) : '');
    setEditCurrency(normalizeCurrency(acc.currency));
    setEditInst(inst);
    setBankLogo(inst?.logoFile || '');
    setBankLogoError(null);
    setIsEditOpen(true);
  };

  const openBankLogoEditor = (inst: Institution) => {
    setLogoBank(inst);
    setBankLogo(inst.logoFile || '');
    setBankLogoError(null);
  };

  /** The real balance typed in the edit form, when it differs from the stored one. */
  const balanceChange = useMemo(() => {
    if (!editAccount) return null;
    const typed = parseMoney(editBalance);
    if (typed === null) return null;
    // A debt is typed as the amount still owed; it is stored as a negative balance.
    const target = editAccount.accountType === 'LOAN' ? -Math.abs(typed) : typed;
    const diff = Math.round((target - editAccount.balance) * 100) / 100;
    return diff === 0 ? null : { target, diff };
  }, [editAccount, editBalance]);

  const handleSaveEdit = async () => {
    if (!editAccount || !editName.trim()) return;
    try {
      const environmentId = currentEnvironmentId || '';
      if (!environmentId) { alert('No active workspace. Please reload.'); return; }
      if (editInst) saveBankLogo(editInst, bankLogo);
      await api.put(`/api/v1/environments/${environmentId}/accounts/${editAccount.id}`, {
        name: editName.trim(),
        currency: editCurrency,
        balance: editAccount.balance,
        provider: editInst?.id ?? null,
        bankId: editInst?.bankId ?? null,
        maskedNumber: editMasked.trim() || null,
        accountType: editAccount.accountType,
        category: editAccount.accountCategory,
        // Zero removes the plan; other accounts send nothing and keep theirs.
        monthlyPayment: editAccount.accountType === 'LOAN' ? parseMoney(editMonthly) ?? 0 : undefined,
      });
      // A new real balance is saved as a "Balance adjustment" for the difference,
      // so the history stays consistent and the adjustment can be deleted to undo.
      if (balanceChange !== null) {
        await api.post(`/api/v1/environments/${environmentId}/accounts/${editAccount.id}/balance-adjustment`, {
          balance: Number(balanceChange.target.toFixed(2)),
        });
        const txResponse = await listTransactions(environmentId, { status: 'POSTED' });
        setTransactions(txResponse.items || []);
      }
      const updated = await fetchAccounts(environmentId);
      setAccounts(updated);
      window.dispatchEvent(new Event('accounts:updated'));
      setIsEditOpen(false);
      setEditAccount(null);
    } catch (err) {
      console.error('Failed to update account:', err);
      alert('Failed to save changes. Please try again.');
    }
  };

  const handleDeleteAccount = async (target: AccountRecord | null = editAccount) => {
    if (!target) return;

    const confirmed = await confirmDialog({
      title: `Delete "${target.name}"?`,
      message: 'Only an account with no transactions can be deleted. It is hidden, not erased.',
    });
    if (!confirmed) return;

    try {
      const environmentId = currentEnvironmentId || '';
      if (!environmentId) {
        alert('No active workspace. Please reload.');
        return;
      }

      await api.delete(`/api/v1/environments/${environmentId}/accounts/${target.id}`);

      const [updatedAccounts, txResponse] = await Promise.all([
        fetchAccounts(environmentId),
        listTransactions(environmentId, { status: 'POSTED' }),
      ]);

      setAccounts(updatedAccounts);
      setTransactions(txResponse.items || []);
      
      window.dispatchEvent(new Event('accounts:updated'));
      setIsEditOpen(false);
      setEditAccount(null);
      setSelectedId('');
    } catch (err: any) {
      console.error('Failed to delete account:', err);
      const status = err?.response?.status;
      if (status === 409) {
        alert('This account has transactions and cannot be deleted.');
        return;
      }
      alert('Failed to delete account. Please try again.');
    }
  };

  // Sync manual currency with environment's base currency
  useEffect(() => {
    if (currentEnvironment?.baseCurrency) {
      setManualCurrency(currentEnvironment.baseCurrency);
    }
  }, [currentEnvironment?.baseCurrency]);

  // Fetch accounts and transactions from backend
  useEffect(() => {
    const loadAccounts = async () => {
      try {
        const environmentId = currentEnvironmentId || '';
        if (!environmentId) return;
        const [data, txResponse] = await Promise.all([
          fetchAccounts(environmentId),
          listTransactions(environmentId, { status: 'POSTED' }),
        ]);
        setAccounts(data);
        setTransactions(txResponse.items || []);
      } catch (error) {
        console.error('Failed to load accounts:', error);
        setAccounts([]);
        setTransactions([]);
      } finally {
        setLoading(false);
      }
    };

    loadAccounts();
  }, [currentEnvironmentId]);

  const rangeStart = useMemo(() => getRangeStartDate(activeRange), [activeRange]);

  const filteredTransactions = useMemo(() => {
    if (!rangeStart) return transactions;
    const startTs = rangeStart.getTime();
    return transactions.filter((tx) => new Date(tx.transactionDate).getTime() >= startTs);
  }, [transactions, rangeStart]);

  const accountEffect = (tx: ApiTransactionResponse, accountId: string): number => {
    const amount = Math.abs(Number(tx.amount) || 0);
    if (tx.type === 'TRANSFER') {
      if (tx.fromAccountId === accountId) return -amount;
      if (tx.toAccountId === accountId) return amount;
      return 0;
    }

    if (tx.accountId !== accountId) return 0;
    return tx.type === 'INCOME' ? amount : -amount;
  };

  const dayAxis = useMemo(() => {
    const keys = new Set<string>();
    const start = rangeStart || (transactions.length > 0 ? new Date(Math.min(...transactions.map((tx) => new Date(tx.transactionDate).getTime()))) : new Date());
    const end = new Date();

    if (activeRange === 'ALL') {
      filteredTransactions.forEach((tx) => keys.add(toDayKey(tx.transactionDate)));
      keys.add(toDayKey(start.toISOString()));
      keys.add(toDayKey(end.toISOString()));
      return Array.from(keys).sort();
    }

    const cursor = new Date(start);
    while (cursor <= end) {
      keys.add(toDayKey(cursor.toISOString()));
      cursor.setDate(cursor.getDate() + 1);
    }

    return Array.from(keys).sort();
  }, [activeRange, filteredTransactions, rangeStart, transactions]);

  const accountDeltaById = useMemo(() => {
    const deltas = new Map<string, number>();
    accounts.forEach((account) => deltas.set(account.id, 0));

    filteredTransactions.forEach((tx) => {
      accounts.forEach((account) => {
        const effect = accountEffect(tx, account.id);
        if (effect !== 0) {
          deltas.set(account.id, (deltas.get(account.id) || 0) + effect);
        }
      });
    });

    return deltas;
  }, [accounts, filteredTransactions]);

  const accountSeriesById = useMemo(() => {
    const byAccount = new Map<string, number[]>();

    accounts.forEach((account) => {
      const byDay = new Map<string, number>();
      filteredTransactions.forEach((tx) => {
        const effect = accountEffect(tx, account.id);
        if (!effect) return;
        const day = toDayKey(tx.transactionDate);
        byDay.set(day, (byDay.get(day) || 0) + effect);
      });

      const delta = accountDeltaById.get(account.id) || 0;
      const startBalance = account.balance - delta;
      let running = startBalance;
      const series: number[] = [];

      dayAxis.forEach((day) => {
        running += byDay.get(day) || 0;
        series.push(running);
      });

      byAccount.set(account.id, series.length > 0 ? series : [account.balance, account.balance]);
    });

    return byAccount;
  }, [accounts, filteredTransactions, dayAxis, accountDeltaById]);

  const computedAccounts = useMemo(() => {
    return accounts.map((account) => {
      const delta = accountDeltaById.get(account.id) || 0;
      const startBalance = account.balance - delta;
      const trend: 'up' | 'down' = account.balance >= startBalance ? 'up' : 'down';
      const series = accountSeriesById.get(account.id) || [account.balance, account.balance];

      return {
        ...account,
        changePercent: percentChange(account.balance, startBalance),
        trend,
        sparklinePath: buildPath(series, 100, 40),
        detailChartPath: buildPath(series, 1000, 100),
      };
    });
  }, [accounts, accountDeltaById, accountSeriesById]);

  const selectedAccount = computedAccounts.find((account) => account.id === selectedId) || computedAccounts[0];

  useEffect(() => {
    const environmentId = currentEnvironmentId || '';
    if (!environmentId || !selectedAccount) {
      setItemDetailsByParent({});
      return;
    }

    const itemizedParentIds = filteredTransactions
      .filter((tx) => !tx.parentId && tx.itemized && accountEffect(tx, selectedAccount.id) !== 0)
      .map((tx) => tx.id);

    if (itemizedParentIds.length === 0) {
      setItemDetailsByParent({});
      return;
    }

    let isMounted = true;

    const loadItemDetails = async () => {
      const detailEntries = await Promise.all(
        itemizedParentIds.map(async (parentId) => {
          try {
            const details = await getTransactionDetails(environmentId, parentId);
            return [parentId, details.items || []] as const;
          } catch (error) {
            console.error('Failed to fetch itemized details for parent:', parentId, error);
            return [parentId, []] as const;
          }
        }),
      );

      if (!isMounted) return;

      const nextMap: Record<string, ApiTransactionItemResponse[]> = {};
      detailEntries.forEach(([parentId, items]) => {
        nextMap[parentId] = [...items];
      });
      setItemDetailsByParent(nextMap);
    };

    void loadItemDetails();

    return () => {
      isMounted = false;
    };
  }, [currentEnvironmentId, filteredTransactions, selectedAccount]);

  const summaryData = useMemo<AccountSummaryData>(() => {
    const assetAccounts = computedAccounts.filter((account) => !isDebtAccount(account));
    const debtAccounts = computedAccounts.filter((account) => isDebtAccount(account));

    const currentAssets = assetAccounts.reduce((sum, account) => sum + account.balance, 0);
    const creditSum = debtAccounts.reduce((sum, account) => sum + account.balance, 0);
    const currentDebt = Math.abs(Math.min(0, creditSum));

    const assetDelta = assetAccounts.reduce((sum, account) => sum + (accountDeltaById.get(account.id) || 0), 0);
    const creditDelta = debtAccounts.reduce((sum, account) => sum + (accountDeltaById.get(account.id) || 0), 0);

    const startAssets = currentAssets - assetDelta;
    const startCreditSum = creditSum - creditDelta;
    const startDebt = Math.abs(Math.min(0, startCreditSum));

    const assetsSeries = dayAxis.map((_, idx) =>
      assetAccounts.reduce((sum, account) => sum + ((accountSeriesById.get(account.id) || [account.balance])[idx] || 0), 0),
    );
    // Card balances are negative (what is owed); the debt line shows the amount owed, so it rises as debt grows.
    const debtSeries = dayAxis.map((_, idx) =>
      Math.abs(Math.min(0, debtAccounts.reduce((sum, account) => sum + ((accountSeriesById.get(account.id) || [account.balance])[idx] || 0), 0))),
    );

    // Assets and debt share one scale: 3 029 of debt must sit below 3 870 of assets, not at the same height.
    const assetLine = assetsSeries.length ? assetsSeries : [currentAssets, currentAssets];
    const debtLine = debtSeries.length ? debtSeries : [currentDebt, currentDebt];
    const sharedRange = { min: Math.min(0, ...assetLine, ...debtLine), max: Math.max(...assetLine, ...debtLine) };

    const currentNet = currentAssets + creditSum;
    const startNet = startAssets + startCreditSum;

    return {
      totalNetWorth: currentNet,
      netWorthChange: percentChange(currentNet, startNet),
      netWorthTrend: currentNet >= startNet ? 'up' : 'down',
      netWorthPath: buildPath(assetLine, 400, 120, sharedRange),
      assets: currentAssets,
      assetsChange: percentChange(currentAssets, startAssets),
      assetsTrend: currentAssets >= startAssets ? 'up' : 'down',
      debt: currentDebt,
      debtChange: percentChange(currentDebt, startDebt),
      debtTrend: currentDebt <= startDebt ? 'down' : 'up',
      debtPath: buildPath(debtLine, 400, 120, sharedRange),
    };
  }, [computedAccounts, accountDeltaById, dayAxis, accountSeriesById]);

  const selectedAccountTransactions = useMemo<AccountTransaction[]>(() => {
    if (!selectedAccount) return [];

    const childrenByParentId = new Map<string, ApiTransactionResponse[]>();
    filteredTransactions.forEach((tx) => {
      if (!tx.parentId) return;
      const existing = childrenByParentId.get(tx.parentId) || [];
      existing.push(tx);
      childrenByParentId.set(tx.parentId, existing);
    });

    return filteredTransactions
      .filter((tx) => !tx.parentId)
      .map((tx) => {
        const effect = accountEffect(tx, selectedAccount.id);
        if (!effect) return null;

        const childRows = childrenByParentId.get(tx.id) || [];
        const detailedItems = itemDetailsByParent[tx.id] || [];
        const categorizedDetailedItems = detailedItems.filter((item) => (item.categoryName || '').trim().length > 0);
        const categorizedChildren = childRows.filter((child) => (child.categoryName || '').trim().length > 0);

        let effectiveCategory = (tx.categoryName || '').trim();
        let effectiveEmoji = tx.categoryEmoji || '';

        if (detailedItems.length > 0) {
          const uniqueDetailedCategories = Array.from(
            new Set(categorizedDetailedItems.map((item) => (item.categoryName || '').trim().toUpperCase())),
          );

          if (uniqueDetailedCategories.length === 1) {
            effectiveCategory = uniqueDetailedCategories[0];
            effectiveEmoji = resolveCategoryEmoji(effectiveCategory);
          } else if (uniqueDetailedCategories.length > 1) {
            effectiveCategory = 'MIXED';
            effectiveEmoji = '🧩';
          }
        } else if (childRows.length > 0) {
          const uniqueChildCategories = Array.from(
            new Set(categorizedChildren.map((child) => (child.categoryName || '').trim().toUpperCase())),
          );

          if (uniqueChildCategories.length === 1) {
            effectiveCategory = uniqueChildCategories[0];
            const matchedChild = categorizedChildren.find(
              (child) => (child.categoryName || '').trim().toUpperCase() === effectiveCategory,
            );
            effectiveEmoji = matchedChild?.categoryEmoji || effectiveEmoji;
          } else if (uniqueChildCategories.length > 1) {
            effectiveCategory = 'MIXED';
            effectiveEmoji = '🧩';
          }
        }

        if (!effectiveCategory) {
          effectiveCategory = 'UNCATEGORIZED';
        }

        return {
          id: tx.id,
          date: new Intl.DateTimeFormat('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          }).format(new Date(tx.transactionDate)),
          transactionDate: tx.transactionDate,
          createdAt: tx.createdAt || undefined,
          merchant: resolveTransactionLabel(tx),
          amount: Math.abs(Number(tx.amount) || 0),
          category: isBalanceAdjustment(tx) ? 'BALANCE ADJUSTMENT' : effectiveCategory.toUpperCase(),
          categoryEmoji: isBalanceAdjustment(tx) ? '⚖️' : effectiveEmoji || (tx.type === 'TRANSFER' ? '🔄' : '🏷️'),
          income: effect > 0,
          accountId: selectedAccount.id,
          type: tx.type,
          count: tx.itemized ? (detailedItems.length || tx.itemCount || childRows.length) : undefined,
        } as AccountTransaction;
      })
      .filter((item): item is AccountTransaction => Boolean(item))
      .sort((a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime());
  }, [filteredTransactions, itemDetailsByParent, selectedAccount]);

  /** A payment into a debt: a transfer from one of the user's accounts, so it is never spending. */
  const handlePayDebt = async (debt: AccountRecord, fromAccountId: string, amount: number) => {
    const environmentId = currentEnvironmentId || '';
    if (!environmentId) throw new Error('No active workspace');
    await createTransaction(environmentId, {
      type: 'TRANSFER',
      fromAccountId,
      toAccountId: debt.id,
      amount,
      currency: debt.currency,
      transactionDate: new Date().toISOString(),
      description: `Payment · ${debt.name}`,
    });
    const [updatedAccounts, txResponse] = await Promise.all([
      fetchAccounts(environmentId),
      listTransactions(environmentId, { status: 'POSTED' }),
    ]);
    setAccounts(updatedAccounts);
    setTransactions(txResponse.items || []);
    window.dispatchEvent(new Event('accounts:updated'));
  };
  /** Accounts a debt can be paid from: same currency, not a debt. */
  const payFromFor = (debt: AccountRecord) =>
    accounts.filter((acc) => !isDebtAccount(acc) && normalizeCurrency(acc.currency) === normalizeCurrency(debt.currency));

  const closeAll = () => {
    setIsInstOpen(false);
    setIsTypeOpen(false);
    setIsManualOpen(false);
    setPickedInst(null);
    setPickedType(null);
    setLogoBank(null);
  };

  const handleAddAccount = async () => {
    // Validate form
    if (!manualName.trim()) {
      alert('Please enter an account name');
      return;
    }
    const balance = parseFloat(manualValue.replace(',', '.'));
    if (manualValue.trim() === '' || Number.isNaN(balance)) {
      alert('Please enter a valid balance. Negative amounts are allowed.');
      return;
    }
    try {
      const environmentId = currentEnvironmentId || '';
      if (!environmentId) { alert('No active workspace. Please reload.'); return; }

      // Map account type ID to backend enum
      const typeMap: Record<string, 'CHECKING' | 'SAVINGS' | 'CREDIT_CARD' | 'INVESTMENT' | 'LOAN'> = {
        'loan': 'LOAN',
        'checking': 'CHECKING',
        'savings': 'SAVINGS',
        'credit_card': 'CREDIT_CARD',
        'investment': 'INVESTMENT'
      };

      // Map category to backend enum
      const categoryMap: Record<'Depository' | 'Credit cards' | 'Investments' | 'Debts', 'DEPOSITORY' | 'CREDIT_CARDS' | 'INVESTMENTS' | 'LOANS'> = {
        'Debts': 'LOANS',
        'Depository': 'DEPOSITORY',
        'Credit cards': 'CREDIT_CARDS',
        'Investments': 'INVESTMENTS'
      };

      if (!pickedType) {
        alert('Please select an account type');
        return;
      }

      const resolvedType = {
        accountType: typeMap[pickedType.id],
        category: categoryMap[pickedType.category],
      };

      const payload = {
        name: manualName.trim(),
        currency: manualCurrency,
        // A debt is typed as the amount owed and stored as a negative balance.
        initialBalance: pickedType.id === 'loan' ? -Math.abs(balance) : balance,
        monthlyPayment: pickedType.id === 'loan' ? parseMoney(manualMonthly) : null,
        provider: pickedInst?.id || null,
        bankId: pickedInst?.bankId || null,
        maskedNumber: manualMasked.trim() || null,
        accountType: resolvedType.accountType,
        category: resolvedType.category
      };

      await api.post(`/api/v1/environments/${environmentId}/accounts`, payload);

      // Reload accounts
      const previousIds = new Set(accounts.map((account) => account.id));
      const updatedAccounts = await fetchAccounts(environmentId);
      const added = updatedAccounts.find((account) => !previousIds.has(account.id));
      if (added) setFreshAccountIds((prev) => pinId(prev, added.id));
      setAccounts(updatedAccounts);
      window.dispatchEvent(new Event('accounts:updated'));

      // Reset form and close
      setManualName('');
      setManualValue('');
      setManualCurrency(currentEnvironment?.baseCurrency ?? 'PLN');
      setManualMasked('');
      setManualMonthly('');
      setPickedType(null);
      setPickedInst(null);
      closeAll();
    } catch (error: unknown) {
      console.error('Failed to create account:', error);
      const status = (error as { response?: { status?: number } })?.response?.status;
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      if (status === 401) {
        alert('Your session expired. Log in again, then add the account with the negative balance.');
        return;
      }
      alert(message ? `Failed to create account: ${message}` : 'Failed to create account. Please try again.');
    }
  };

  const openManual = () => { setIsInstOpen(false); setIsTypeOpen(false); setIsManualOpen(true); };

  const pickInstitution = (inst: Institution) => {
    setPickedInst(inst);
    setBankLogo(inst.logoFile || '');
    setBankLogoError(null);
    setIsInstOpen(false);
    setIsTypeOpen(true);
  };

  const logoTarget = (): Institution | null => {
    if (logoBank) return logoBank;
    if (isEditOpen) return editInst;
    return pickedInst;
  };

  const applyBankLogo = (raw: string) => {
    const inst = logoTarget();
    const result = normalizeLogoLink(raw);
    if ('error' in result) {
      setBankLogoError(result.error);
      return Promise.resolve(false);
    }
    setBankLogo(result.url);
    setBankLogoError(null);
    return saveBankLogo(inst, result.url);
  };

  const saveBankLogo = (inst: Institution | null, value = bankLogo): Promise<boolean> => {
    if (!inst) return Promise.resolve(false);
    const parsed = normalizeLogoLink(value);
    if ('error' in parsed) {
      setBankLogoError(parsed.error);
      return Promise.resolve(false);
    }
    const next = parsed.url;
    const persist = updateBankLogo(inst.bankId, next);
    return persist
      .then(() => {
        setBankLogo(next);
        setBankLogoError(null);
        if (pickedInst?.bankId === inst.bankId) setPickedInst({ ...pickedInst, logoFile: next });
        if (editInst?.bankId === inst.bankId) setEditInst({ ...editInst, logoFile: next });
        if (logoBank?.bankId === inst.bankId) setLogoBank({ ...logoBank, logoFile: next });
        return true;
      })
      .catch((error) => {
        console.error('Failed to save bank logo:', error);
        setBankLogoError('Could not save the logo link.');
        return false;
      });
  };

  const pickAccountType = (type: typeof ACCOUNT_TYPES[number]) => {
    setPickedType(type);
    setManualName(`${pickedInst?.displayName ?? ''} ${type.label}`.trim());
    setIsTypeOpen(false);
    setIsManualOpen(true);
  };

  useEffect(() => {
    setOnAddAccount(() => setIsInstOpen(true));
    return () => setOnAddAccount(undefined);
  }, [setOnAddAccount]);

  // The account's editable fields: in the edit window, and in the account sheet on phones.
  const editFields = (
    <>
      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-[#486e9e] font-medium">Account name</label>
        <input
          type="text"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-[#486e9e] font-medium">{editAccount?.accountType === 'LOAN' ? 'Amount you still owe' : 'Current balance'}</label>
        <input
          type="text"
          inputMode="decimal"
          value={editBalance}
          onChange={(e) => setEditBalance(e.target.value)}
          className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors tabular-nums"
        />
        <span className="text-[11px] text-[#4e617d] leading-snug">
          {balanceChange && editAccount
            ? `Saves a balance adjustment of ${balanceChange.diff > 0 ? '+' : '−'}${formatMoney(Math.abs(balanceChange.diff), editAccount.currency)}. It is not spending or income.`
            : editAccount?.accountType === 'LOAN'
              ? 'To pay back part of it, use Record payment instead.'
              : 'Type the balance your bank shows. The difference is saved as a balance adjustment.'}
        </span>
      </div>

      {editAccount?.accountType === 'LOAN' && (
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-[#486e9e] font-medium">Monthly payment <span className="opacity-50">(optional)</span></label>
          <input
            type="text"
            inputMode="decimal"
            value={editMonthly}
            onChange={(e) => setEditMonthly(e.target.value)}
            placeholder="e.g. 100"
            className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors tabular-nums"
          />
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-[#486e9e] font-medium">Bank</label>
        <select
          value={editInst?.bankId ?? ''}
          onChange={(e) => {
            const next = institutions.find((bank) => bank.bankId === e.target.value) ?? null;
            setEditInst(next);
            setBankLogo(next?.logoFile || '');
            setBankLogoError(null);
          }}
          className="bg-[#0d1e35] border border-white/10 rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:border-[#5b96f1]/50 transition-colors"
        >
          <option value="">None (manual)</option>
          {institutions.map((bank) => (
            <option key={bank.bankId} value={bank.bankId}>{bank.displayName}</option>
          ))}
        </select>
      </div>

      {editInst && (
        <BankLogoField
          institution={editInst}
          value={bankLogo}
          error={bankLogoError}
          onValueChange={(value) => {
            setBankLogo(value);
            setBankLogoError(null);
          }}
          onApply={applyBankLogo}
          onError={setBankLogoError}
        />
      )}

      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-[#486e9e] font-medium">Last 4 digits <span className="opacity-50">(optional)</span></label>
        <input
          type="text"
          value={editMasked}
          onChange={(e) => setEditMasked(e.target.value.replace(/\D/g, '').slice(0, 4))}
          placeholder="e.g. 1234"
          maxLength={4}
          className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors tabular-nums"
        />
      </div>

    </>
  );
  // Editing happens in place, in the account's sheet (phones) or its detail panel
  // (desktop): the pencil turns into ✓, ✓ saves, and closing or leaving cancels.
  const inlineEditing = isEditOpen && !!editAccount && editAccount.id === selectedAccount?.id && (!isMobile || selectedId === editAccount.id);
  /** The list's pencil: opens the account and starts editing it; as ✓ it saves. */
  const editFromList = (acc: AccountRecord) => {
    if (inlineEditing && editAccount?.id === acc.id) {
      if (editName.trim()) void handleSaveEdit();
      return;
    }
    if (selectedId !== acc.id) setSelectedId(acc.id);
    openEdit(acc);
  };

  return (
    <div className="flex flex-1 overflow-hidden bg-[#010810] font-manrope">
      
      {/* ── LEFT PANEL: Account Feed ── */}
      <div className={`
        flex-1 flex flex-col overflow-hidden 
        flex
        md:w-1/2
      `}>
        
        <div className="flex-1 min-w-0 overflow-x-hidden overflow-y-auto no-scrollbar pt-10">
          {/* Net Worth Summary Chart */}
          <div className="px-4 md:px-8 mb-6 md:mb-10">
            <NetWorthChartCard
              data={summaryData}
              currency={currentEnvironment?.baseCurrency ?? selectedAccount?.currency ?? 'PLN'}
              activeRange={activeRange}
              onRangeChange={setActiveRange}
            />
          </div>

          {/* Account Lists grouped by section */}
          <div className="pb-32">
            {computedAccounts.length === 0 ? (
              <div className="px-4 md:px-8 py-6 text-[#4e617d] text-sm text-center">
                {loading ? 'Loading accounts...' : 'No accounts yet. Click "Add Account" to get started.'}
              </div>
            ) : (
              categories.map(cat => {
                const inSection = computedAccounts.filter(a => a.category === cat);
                const { fresh, rest } = partitionFresh(inSection, freshAccountIds);
                rest.sort((a, b) => registrationTimeOf(b.createdAt) - registrationTimeOf(a.createdAt));
                const items = [...fresh, ...rest];
                if (items.length === 0) return null;
                const isCollapsed = !!collapsed[cat];

                return (
                  <div key={cat} className="mb-8">
                    <div
                      className="px-4 md:px-8 py-3 flex items-center gap-2 group cursor-pointer select-none"
                      onClick={() => setCollapsed(prev => ({ ...prev, [cat]: !prev[cat] }))}
                    >
                      <span
                        className="material-symbols-outlined text-[18px] text-[#4e617d] transition-transform duration-200"
                        style={{ transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)' }}
                      >
                        expand_more
                      </span>
                      <h5 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6b7c94] group-hover:text-white transition-colors">
                        {cat}
                      </h5>
                      <span className="text-[11px] tabular-nums text-[#3d4d63]">{items.length}</span>
                    </div>
                    
                    {!isCollapsed && (
                      <div className="">
                        {items.map(acc => (
                          <AccountListItem 
                            key={acc.id}
                            account={acc}
                            isSelected={selectedId === acc.id}
                            onClick={() => setSelectedId(acc.id)}
                            onEdit={(e) => { e.stopPropagation(); editFromList(acc); }}
                            editing={inlineEditing && editAccount?.id === acc.id}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <PanelDivider className="hidden md:block" />

      {/* ── RIGHT PANEL: Account Detail ── */}
      <div className={`
        flex-1 flex-col overflow-y-auto no-scrollbar bg-[#020914]/40 
        hidden md:flex
        md:w-1/2
      `}>
        {selectedAccount ? (
          <>
            {/* Actions: the pencil turns into ✓ and saves; the fields show below while editing. */}
            <div className="flex justify-end gap-2 px-8 pt-6 -mb-4">
              <RoundAction
                label={inlineEditing ? 'Save account' : 'Edit account'}
                active={inlineEditing}
                onClick={() => {
                  if (!inlineEditing) openEdit(selectedAccount);
                  else if (editName.trim()) void handleSaveEdit();
                }}
              >
                {inlineEditing ? <span className="material-symbols-outlined text-[16px] leading-none">check</span> : <EditIcon size={15} />}
              </RoundAction>
              <RoundAction label="Delete account" danger onClick={() => void handleDeleteAccount(selectedAccount)}>
                <span className="material-symbols-outlined text-[16px] leading-none">delete</span>
              </RoundAction>
            </div>
            {inlineEditing && (
              <form
                className="flex flex-col gap-4 px-8 pt-8 pb-2"
                onSubmit={(e) => { e.preventDefault(); if (editName.trim()) void handleSaveEdit(); }}
              >
                {editFields}
                <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
              </form>
            )}
            {selectedAccount.accountType === 'LOAN' && (
              <DebtPlanCard
                className="mx-8 mt-6"
                account={selectedAccount}
                transactions={selectedAccountTransactions}
                payFrom={payFromFor(selectedAccount)}
                onPay={(fromId, amount) => handlePayDebt(selectedAccount, fromId, amount)}
              />
            )}
            {/* Account Detail Header & Visuals */}
            <AccountDetailView
              account={selectedAccount}
              activeRange={activeRange}
              onRangeChange={setActiveRange}
              onBack={() => setSelectedId('')}
            />

            {/* Transaction Feed Header */}
            <AccountTransactionFeed transactions={selectedAccountTransactions} currency={selectedAccount.currency} />
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-[#4e617d]">
            <p className="text-center text-sm">
              {loading ? 'Loading accounts...' : 'Select an account to view details'}
            </p>
          </div>
        )}
      </div>

      {/* ── PHONES: the account opens in a sheet over the list ── */}
      {isMobile && selectedId && selectedAccount?.id === selectedId && (
        <AccountDetailSheet
          account={selectedAccount}
          transactions={selectedAccountTransactions}
          activeRange={activeRange}
          onRangeChange={setActiveRange}
          editing={inlineEditing}
          editForm={editFields}
          extra={selectedAccount.accountType === 'LOAN' ? (
            <DebtPlanCard
              className="mx-4 mt-4"
              account={selectedAccount}
              transactions={selectedAccountTransactions}
              payFrom={payFromFor(selectedAccount)}
              onPay={(fromId, amount) => handlePayDebt(selectedAccount, fromId, amount)}
            />
          ) : undefined}
          canSave={editName.trim().length > 0}
          onEdit={() => openEdit(selectedAccount)}
          onSave={handleSaveEdit}
          onDelete={() => handleDeleteAccount(selectedAccount)}
          onClose={() => { setIsEditOpen(false); setEditAccount(null); setSelectedId(''); }}
        />
      )}

      {/* ── INSTITUTION PICKER MODAL ── */}
      {isInstOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-end md:items-center justify-center bg-dark-neutral-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) closeAll(); }}
        >
          <div className="bg-dark-neutral-surface border-t md:border border-dark-neutral-border rounded-t-2xl md:rounded-2xl p-6 md:p-8 w-full md:max-w-md max-h-[85vh] md:max-h-[72vh] overflow-y-auto shadow-2xl pb-[max(env(safe-area-inset-bottom),80px)] md:pb-8">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <p className="text-[11px] font-semibold tracking-[0.15em] text-[#486e9e] uppercase">
                Select Institution
              </p>
              <button
                onClick={closeAll}
                className="text-[#486e9e] hover:text-white transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* 3-column grid — logo or letter plus the bank name so tiles are identifiable */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              {institutions.map((inst) => (
                <div
                  key={inst.bankId}
                  className="relative rounded-xl bg-white/5 border border-white/8 hover:border-[#5b96f1]/40 hover:bg-white/10 transition-all min-h-[96px]"
                >
                  <button
                    type="button"
                    onClick={() => pickInstitution(inst)}
                    className="flex flex-col items-center justify-center gap-2 py-4 px-2 w-full min-h-[96px]"
                  >
                    <BankMark institution={inst} />
                    <span className="text-[11px] leading-tight text-center text-white/80 font-medium line-clamp-2">
                      {inst.displayName}
                    </span>
                  </button>
                  <button
                    type="button"
                    title={`Change ${inst.displayName} logo`}
                    aria-label={`Change ${inst.displayName} logo`}
                    onClick={() => openBankLogoEditor(inst)}
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-md bg-black/40 text-[#9eb6d4] hover:text-white hover:bg-[#5b96f1]/40 flex items-center justify-center"
                  >
                    <span className="material-symbols-outlined text-[15px]">add_photo_alternate</span>
                  </button>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="border-t border-white/8 pt-5 text-center space-y-3">
              <p className="text-[#4e617d] text-xs">
                Connect other institutions via Open Banking
              </p>
              <button
                onClick={openManual}
                className="text-[#5b96f1] hover:text-white text-xs transition-colors underline underline-offset-2"
              >
                Don't see your bank? Add account manually
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── ACCOUNT TYPE PICKER MODAL ── */}
      {isTypeOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-end md:items-center justify-center bg-dark-neutral-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) closeAll(); }}
        >
          <div className="bg-dark-neutral-surface border-t md:border border-dark-neutral-border rounded-t-2xl md:rounded-2xl p-6 md:p-8 w-full md:max-w-md max-h-[85vh] md:max-h-[72vh] overflow-y-auto shadow-2xl pb-[max(env(safe-area-inset-bottom),80px)] md:pb-8">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] font-semibold tracking-[0.15em] text-[#486e9e] uppercase">
                Account Type
              </p>
              <button onClick={closeAll} className="text-[#486e9e] hover:text-white transition-colors">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <p className="text-[#4e617d] text-xs mb-4">
              What kind of account do you have at{' '}
              <span className="text-white font-medium">{pickedInst?.displayName || ''}</span>?
            </p>

            {pickedInst && (
              <div className="mb-5">
                <BankLogoField
                  institution={pickedInst}
                  value={bankLogo}
                  error={bankLogoError}
                  onValueChange={(value) => {
                    setBankLogo(value);
                    setBankLogoError(null);
                  }}
                  onApply={applyBankLogo}
                  onError={setBankLogoError}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 mb-5">
              {ACCOUNT_TYPES.map((type) => (
                <button
                  key={type.id}
                  onClick={() => pickAccountType(type)}
                  className="flex flex-col items-start gap-3 p-4 rounded-xl bg-white/5 border border-white/8 hover:border-white/20 hover:bg-white/10 transition-all text-left"
                >
                  <span
                    className="w-9 h-9 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: `${type.accent}22`, color: type.accent }}
                  >
                    <span className="material-symbols-outlined text-[20px]">{type.icon}</span>
                  </span>
                  <div>
                    <p className="text-white text-sm font-medium leading-tight">{type.label}</p>
                    <p className="text-[#4e617d] text-[11px] mt-0.5">{type.sub}</p>
                  </div>
                </button>
              ))}
            </div>

            <button
              onClick={() => { setIsTypeOpen(false); setIsInstOpen(true); }}
              className="w-full py-2.5 rounded-lg border border-white/10 text-[#486e9e] hover:text-white hover:border-white/20 transition-all text-sm font-medium"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {/* ── MANUAL ACCOUNT MODAL ── */}
      {isManualOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-end md:items-center justify-center bg-dark-neutral-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) closeAll(); }}
        >
          <div className="bg-dark-neutral-surface border-t md:border border-dark-neutral-border rounded-t-2xl md:rounded-2xl p-6 md:p-8 w-full md:max-w-md max-h-[85vh] md:max-h-[72vh] overflow-y-auto shadow-2xl pb-[max(env(safe-area-inset-bottom),80px)] md:pb-8">
            <div className="flex items-center justify-between mb-6">
              <p className="text-[11px] font-semibold tracking-[0.15em] text-[#486e9e] uppercase">
                Add Account Manually
              </p>
              <button onClick={closeAll} className="text-[#486e9e] hover:text-white transition-colors">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {/* Name */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[#486e9e] font-medium">Account name</label>
                <input
                  type="text"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder={pickedType?.id === 'loan' ? 'e.g. Debt to João' : 'e.g. Wallet, Savings...'}
                  className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors"
                />
              </div>

              {/* Value */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[#486e9e] font-medium">{pickedType?.id === 'loan' ? `Amount you owe (${manualCurrency})` : `Current value (${manualCurrency})`}</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={manualValue}
                  onChange={(e) => setManualValue(e.target.value)}
                  placeholder={pickedType?.id === 'loan' ? 'e.g. 500' : '0.00 or -40.00'}
                  className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors"
                />
              </div>

              {pickedType?.id === 'loan' && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-[#486e9e] font-medium">Monthly payment <span className="opacity-50">(optional)</span></label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={manualMonthly}
                    onChange={(e) => setManualMonthly(e.target.value)}
                    placeholder="e.g. 100"
                    className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors tabular-nums"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[#486e9e] font-medium">Currency</label>
                <select
                  value={manualCurrency}
                  onChange={(e) => setManualCurrency(e.target.value)}
                  className="bg-[#0d1e35] border border-white/10 rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:border-[#5b96f1]/50 transition-colors"
                >
                  {SUPPORTED_CURRENCIES.map((currency) => (
                    <option key={currency.code} value={currency.code}>{currency.code} - {currency.label}</option>
                  ))}
                </select>
              </div>

              {/* Type */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[#486e9e] font-medium">Last 4 digits <span className="opacity-50">(optional)</span></label>
                <input
                  type="text"
                  value={manualMasked}
                  onChange={(e) => setManualMasked(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="e.g. 1234"
                  maxLength={4}
                  className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[#486e9e] font-medium">Account type</label>
                <div className="grid grid-cols-2 gap-2">
                  {ACCOUNT_TYPES.map((type) => {
                    const selected = pickedType?.id === type.id;
                    return (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() => setPickedType(type)}
                        className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all ${
                          selected
                            ? 'border-[#5b96f1]/60 bg-[#5b96f1]/10'
                            : 'border-white/8 bg-white/5 hover:border-white/20'
                        }`}
                      >
                        <span
                          className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${type.accent}22`, color: type.accent }}
                        >
                          <span className="material-symbols-outlined text-[16px]">{type.icon}</span>
                        </span>
                        <span className="text-white text-xs font-medium leading-tight">{type.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 mt-2">
                <button
                  onClick={() => { setIsManualOpen(false); pickedInst ? setIsTypeOpen(true) : setIsInstOpen(true); }}
                  className="flex-1 py-3 rounded-lg border border-white/10 text-[#486e9e] hover:text-white hover:border-white/20 transition-all text-sm font-medium"
                >
                  Back
                </button>
                <button
                  onClick={handleAddAccount}
                  className="flex-1 py-3 rounded-lg bg-[#5b96f1] hover:bg-[#4a7fd8] text-white text-sm font-medium transition-colors"
                >
                  Add account
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {logoBank && (
        <div
          className="fixed inset-0 z-[210] flex items-end md:items-center justify-center bg-dark-neutral-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setLogoBank(null); }}
        >
          <div className="bg-dark-neutral-surface border-t md:border border-dark-neutral-border rounded-t-2xl md:rounded-2xl p-6 md:p-8 w-full md:max-w-md shadow-2xl pb-[max(env(safe-area-inset-bottom),80px)] md:pb-8">
            <div className="flex items-center justify-between mb-6">
              <p className="text-[11px] font-semibold tracking-[0.15em] text-[#486e9e] uppercase">
                {logoBank.displayName} logo
              </p>
              <button onClick={() => setLogoBank(null)} className="text-[#486e9e] hover:text-white transition-colors">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <BankLogoField
              institution={logoBank}
              value={bankLogo}
              error={bankLogoError}
              onValueChange={(value) => {
                setBankLogo(value);
                setBankLogoError(null);
              }}
              onApply={applyBankLogo}
              onError={setBankLogoError}
            />
            <button
              type="button"
              onClick={() => {
                void applyBankLogo(bankLogo).then((ok) => {
                  if (ok) setLogoBank(null);
                });
              }}
              className="mt-6 w-full py-3 rounded-lg bg-[#5b96f1] hover:bg-[#4a7fd8] text-white text-sm font-medium transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

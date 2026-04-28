import React, { useEffect, useMemo, useState } from 'react';
import PanelDivider from '../components/PanelDivider';
import NetWorthChartCard from '../components/Accounts/NetWorthChartCard';
import AccountListItem from '../components/Accounts/AccountListItem';
import AccountDetailView from '../components/Accounts/AccountDetailView';
import AccountTransactionFeed from '../components/Accounts/AccountTransactionFeed';
import type { AccountRecord, AccountTransaction, AccountSummaryData } from '../types/accounts';
import { useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { fetchAccounts } from '../api/accountService';
import {
  getTransactionDetails,
  listTransactions,
  type ApiTransactionItemResponse,
  type ApiTransactionResponse,
} from '../api/transactionService';
import api from '../api/client';
import { SUPPORTED_CURRENCIES, normalizeCurrency } from '../lib/currency';
import { resolveCategoryEmoji } from '../lib/transactions';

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

function buildPath(values: number[], width: number, height: number): string {
  if (values.length === 0) {
    return `M0 ${height / 2} L${width} ${height / 2}`;
  }

  const min = getMinFromSeries(values);
  const max = getMaxFromSeries(values);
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

// ─── Institution data ─────────────────────────────────────────────────────────
type Institution = {
  id: string;
  badge: string;
  color: string;
  bg: string;
};

const POLISH_INSTITUTIONS: Institution[] = [
  { id: 'pko-bp', badge: 'PKO BP', color: '#003087', bg: '#dbeafe' },
  { id: 'pekao', badge: 'Pekao', color: '#111827', bg: '#fee2e2' },
  { id: 'mbank', badge: 'mBank', color: '#e2001a', bg: '#fff1f2' },
  { id: 'ing', badge: 'ING', color: '#ff6200', bg: '#fff7ed' },
  { id: 'santander', badge: 'Santander', color: '#ec0000', bg: '#fef2f2' },
  { id: 'millennium', badge: 'Millennium', color: '#c8102e', bg: '#fce7f3' },
  { id: 'alior', badge: 'Alior', color: '#8b4513', bg: '#fef2f2' },
  { id: 'bnp', badge: 'BNP', color: '#00965e', bg: '#d1fae5' },
  { id: 'credit-agri', badge: 'CA', color: '#00915a', bg: '#dcfce7' },
  { id: 'citi', badge: 'Citi', color: '#003d7a', bg: '#dbeafe' },
  { id: 'nest', badge: 'Nest', color: '#1d4ed8', bg: '#eff6ff' },
  { id: 'velobank', badge: 'Velo', color: '#6d28d9', bg: '#ede9fe' },
];

function renderBankMark(inst: Institution) {
  switch (inst.id) {
    case 'pko-bp':
      return (
        <div className="flex items-center gap-2 leading-none">
          <span className="relative inline-flex w-3.5 h-4 items-end justify-center">
            <span className="w-2.5 h-2.5 border-[2px] border-[#0b4ea2] rounded-full block" />
            <span className="absolute -top-[1px] w-1.5 h-1.5 rounded-full bg-[#ef4444]" />
          </span>
          <span className="text-[#0b4ea2] text-[14px] font-semibold tracking-tight">PKO BP</span>
        </div>
      );
    case 'pekao':
      return (
        <div className="bg-[#e11d2f] rounded-md px-2.5 py-1.5 shadow-[0_0_0_1px_rgba(255,255,255,0.08)]">
          <div className="flex flex-col items-center gap-1 leading-none">
            <svg width="46" height="24" viewBox="0 0 92 48" aria-hidden="true" className="shrink-0">
              <path d="M9 35 C16 28, 22 28, 28 35" stroke="#ffffff" strokeWidth="4" fill="none" strokeLinecap="round" />
              <path d="M30 6 C45 10, 58 20, 66 34" stroke="#ffffff" strokeWidth="4" fill="none" strokeLinecap="round" />
              <path d="M24 10 C32 14, 32 22, 26 28" stroke="#ffffff" strokeWidth="4" fill="none" strokeLinecap="round" />
              <path d="M63 34 C71 26, 80 26, 88 34" stroke="#ffffff" strokeWidth="4" fill="none" strokeLinecap="round" />
            </svg>
            <span className="w-full h-px bg-white/80" />
            <span className="text-white text-[9px] font-semibold tracking-tight">Bank Pekao</span>
          </div>
        </div>
      );
    case 'mbank':
      return (
        <div className="flex items-center gap-2 leading-none">
          <span className="flex flex-col gap-[2px]">
            <span className="w-4 h-[4px] bg-[#ef4444] rounded-sm" />
            <span className="w-4 h-[4px] bg-[#f59e0b] rounded-sm" />
            <span className="w-4 h-[4px] bg-[#16a34a] rounded-sm" />
          </span>
          <span className="text-[#e2001a] text-[16px] font-bold">mBank</span>
        </div>
      );
    case 'ing':
      return (
        <div className="px-3 py-1 rounded bg-[#ff6200] text-black text-[20px] font-bold leading-none tracking-tight">
          ING
        </div>
      );
    case 'santander':
      return (
        <div className="px-2.5 py-1 rounded bg-[#ec0000] text-white text-[13px] font-semibold leading-none">
          Santander
        </div>
      );
    case 'millennium':
      return (
        <img
          src="/bank-logos/millennium.svg"
          alt="Bank Millennium"
          className="h-8 w-auto object-contain"
          draggable={false}
        />
      );
    case 'alior':
      return (
        <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#8b4513] text-white text-[10px] font-bold text-center leading-tight">
          <span className="w-3 h-3 rounded-sm bg-[#d4a373] inline-block" />
          <span>ALIOR<br />BANK</span>
        </div>
      );
    case 'credit-agri':
      return (
        <div className="text-[#00915a] text-[11px] font-bold text-center leading-tight">
          CREDIT<br />AGRICOLE
        </div>
      );
    case 'citi':
      return (
        <div className="relative text-center leading-tight">
          <span className="text-[#1d4ed8] text-[9px] font-medium">płacę z</span>
          <div className="relative inline-block">
            <span className="text-[#003d7a] text-[17px] font-semibold tracking-tight">iPKO</span>
            <span className="absolute left-[2px] top-0 w-2 h-2 rounded-full bg-[#ef4444]" />
          </div>
        </div>
      );
    case 'bnp':
      return (
        <div className="flex items-center gap-1.5 leading-none">
          <span className="w-3.5 h-3.5 rounded-sm bg-[#00915a] inline-block" />
          <span className="text-[#00915a] text-[11px] font-bold">BNP PARIBAS</span>
        </div>
      );
    case 'nest':
      return (
        <div className="flex items-center gap-1.5 leading-none text-[#6b4f3f]">
          <span className="w-3 h-3 rounded-full border border-[#6b4f3f] inline-block" />
          <span className="text-[17px] font-medium italic tracking-tight">nest</span>
        </div>
      );
    case 'velobank':
      return (
        <div className="flex items-center gap-1 leading-none">
          <span className="px-1.5 py-[2px] rounded-sm bg-[#16a34a] text-white text-[9px] font-bold">V</span>
          <span className="px-1.5 py-[2px] rounded-sm bg-[#16a34a] text-white text-[9px] font-bold">E</span>
          <span className="px-1.5 py-[2px] rounded-sm bg-[#16a34a] text-white text-[9px] font-bold">L</span>
          <span className="text-[#16a34a] text-[12px] font-bold ml-1">Bank</span>
        </div>
      );
    default:
      return (
        <span
          className="text-sm font-bold tracking-wide"
          style={{ color: inst.color }}
        >
          {inst.badge}
        </span>
      );
  }
}

const MANUAL_TYPES = ['Cash Wallet', 'Piggy Bank', 'Foreign Account', 'Term Deposit', 'Other'];

const ACCOUNT_TYPES = [
  { id: 'credit_card', label: 'Credit Card',      sub: 'Visa, Mastercard, etc.',  icon: 'credit_card',     accent: '#ef4444', category: 'Credit cards' as const },
  { id: 'checking',    label: 'Checking Account', sub: 'Day-to-day spending',     icon: 'account_balance', accent: '#5b96f1', category: 'Depository'   as const },
  { id: 'savings',     label: 'Savings Account',  sub: 'Interest-bearing',        icon: 'savings',         accent: '#22c55e', category: 'Depository'   as const },
  { id: 'investment',  label: 'Investment',       sub: 'Brokerage, ETFs, stocks', icon: 'trending_up',     accent: '#a78bfa', category: 'Investments'  as const },
];

export default function Accounts() {
  const { setOnAddAccount } = useHeaderSetters();
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const [selectedId, setSelectedId] = useState('1');
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [transactions, setTransactions] = useState<ApiTransactionResponse[]>([]);
  const [itemDetailsByParent, setItemDetailsByParent] = useState<Record<string, ApiTransactionItemResponse[]>>({});
  const [loading, setLoading] = useState(true);
  const [activeRange, setActiveRange] = useState<RangeKey>('1M');
  
  // Add-account modal state
  const [isInstOpen, setIsInstOpen]     = useState(false);
  const [isTypeOpen, setIsTypeOpen]     = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [pickedInst, setPickedInst]     = useState<Institution | null>(null);
  const [manualName, setManualName]     = useState('');
  const [manualValue, setManualValue]   = useState('');
  const [manualCurrency, setManualCurrency] = useState(currentEnvironment?.baseCurrency ?? 'PLN');
  const [manualType, setManualType]     = useState(MANUAL_TYPES[0]);
  const [manualMasked, setManualMasked] = useState('');

  const categories = ['Depository', 'Credit cards', 'Investments'] as const;

  const [pickedType, setPickedType] = useState<typeof ACCOUNT_TYPES[number] | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  // Edit modal state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editAccount, setEditAccount] = useState<AccountRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editMasked, setEditMasked] = useState('');
  const [editCurrency, setEditCurrency] = useState('PLN');

  const openEdit = (acc: AccountRecord) => {
    setEditAccount(acc);
    setEditName(acc.name);
    setEditMasked(acc.maskedNumber ?? '');
    setEditCurrency(normalizeCurrency(acc.currency));
    setIsEditOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!editAccount || !editName.trim()) return;
    try {
      const environmentId = currentEnvironmentId || '';
      if (!environmentId) { alert('No active workspace. Please reload.'); return; }
      await api.put(`/api/v1/environments/${environmentId}/accounts/${editAccount.id}`, {
        name: editName.trim(),
        currency: editCurrency,
        balance: editAccount.balance,
        provider: editAccount.provider ?? null,
        maskedNumber: editMasked.trim() || null,
        accountType: editAccount.accountType,
        category: editAccount.accountCategory,
      });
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

  const handleDeleteAccount = async () => {
    if (!editAccount) return;

    const confirmed = window.confirm(
      `Delete account "${editAccount.name}"? This is a soft delete and can only be done when the account has no transactions.`,
    );
    if (!confirmed) return;

    try {
      const environmentId = currentEnvironmentId || '';
      if (!environmentId) {
        alert('No active workspace. Please reload.');
        return;
      }

      await api.delete(`/api/v1/environments/${environmentId}/accounts/${editAccount.id}`);

      const [updatedAccounts, txResponse] = await Promise.all([
        fetchAccounts(environmentId),
        listTransactions(environmentId, { status: 'POSTED' }),
      ]);

      setAccounts(updatedAccounts);
      setTransactions(txResponse.items || []);
      if (updatedAccounts.length > 0) {
        setSelectedId(updatedAccounts[0].id);
      }

      window.dispatchEvent(new Event('accounts:updated'));
      setIsEditOpen(false);
      setEditAccount(null);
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
        if (data.length > 0) {
          setSelectedId(data[0].id);
        }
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
    const assetAccounts = computedAccounts.filter((account) => account.accountCategory !== 'CREDIT_CARDS');
    const debtAccounts = computedAccounts.filter((account) => account.accountCategory === 'CREDIT_CARDS');

    const currentAssets = assetAccounts.reduce((sum, account) => sum + account.balance, 0);
    const currentDebt = debtAccounts.reduce((sum, account) => sum + account.balance, 0);

    const assetDelta = assetAccounts.reduce((sum, account) => sum + (accountDeltaById.get(account.id) || 0), 0);
    const debtDelta = debtAccounts.reduce((sum, account) => sum + (accountDeltaById.get(account.id) || 0), 0);

    const startAssets = currentAssets - assetDelta;
    const startDebt = currentDebt - debtDelta;

    const assetsSeries = dayAxis.map((_, idx) =>
      assetAccounts.reduce((sum, account) => sum + ((accountSeriesById.get(account.id) || [account.balance])[idx] || 0), 0),
    );
    const debtSeries = dayAxis.map((_, idx) =>
      debtAccounts.reduce((sum, account) => sum + ((accountSeriesById.get(account.id) || [account.balance])[idx] || 0), 0),
    );

    const currentNet = currentAssets - currentDebt;
    const startNet = startAssets - startDebt;

    return {
      totalNetWorth: currentNet,
      netWorthChange: percentChange(currentNet, startNet),
      netWorthTrend: currentNet >= startNet ? 'up' : 'down',
      netWorthPath: buildPath(assetsSeries.length ? assetsSeries : [currentAssets, currentAssets], 400, 120),
      assets: currentAssets,
      assetsChange: percentChange(currentAssets, startAssets),
      assetsTrend: currentAssets >= startAssets ? 'up' : 'down',
      debt: currentDebt,
      debtChange: percentChange(currentDebt, startDebt),
      debtTrend: currentDebt <= startDebt ? 'down' : 'up',
      debtPath: buildPath(debtSeries.length ? debtSeries : [currentDebt, currentDebt], 400, 120),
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
          merchant: resolveTransactionLabel(tx),
          amount: Math.abs(Number(tx.amount) || 0),
          category: effectiveCategory.toUpperCase(),
          categoryEmoji: effectiveEmoji || (tx.type === 'TRANSFER' ? '🔄' : '🏷️'),
          income: effect > 0,
          accountId: selectedAccount.id,
          type: tx.type,
          count: tx.itemized ? (detailedItems.length || tx.itemCount || childRows.length) : undefined,
        } as AccountTransaction;
      })
      .filter((item): item is AccountTransaction => Boolean(item))
      .sort((a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime());
  }, [filteredTransactions, itemDetailsByParent, selectedAccount]);

  const closeAll = () => { setIsInstOpen(false); setIsTypeOpen(false); setIsManualOpen(false); setPickedInst(null); setPickedType(null); };

  const handleAddAccount = async () => {
    // Validate form
    if (!manualName.trim()) {
      alert('Please enter an account name');
      return;
    }
    if (!manualValue || parseFloat(manualValue) < 0) {
      alert('Please enter a valid balance');
      return;
    }
    try {
      const environmentId = currentEnvironmentId || '';
      if (!environmentId) { alert('No active workspace. Please reload.'); return; }

      // Map account type ID to backend enum
      const typeMap: Record<string, 'CHECKING' | 'SAVINGS' | 'CREDIT_CARD' | 'INVESTMENT'> = {
        'checking': 'CHECKING',
        'savings': 'SAVINGS',
        'credit_card': 'CREDIT_CARD',
        'investment': 'INVESTMENT'
      };

      // Map category to backend enum
      const categoryMap: Record<'Depository' | 'Credit cards' | 'Investments', 'DEPOSITORY' | 'CREDIT_CARDS' | 'INVESTMENTS'> = {
        'Depository': 'DEPOSITORY',
        'Credit cards': 'CREDIT_CARDS',
        'Investments': 'INVESTMENTS'
      };

      // Manual flow does not set pickedType, so resolve the backend type/category from manualType.
      const manualTypeMap: Record<string, { accountType: 'CHECKING' | 'SAVINGS' | 'CREDIT_CARD' | 'INVESTMENT'; category: 'DEPOSITORY' | 'CREDIT_CARDS' | 'INVESTMENTS' }> = {
        'Cash Wallet': { accountType: 'CHECKING', category: 'DEPOSITORY' },
        'Piggy Bank': { accountType: 'SAVINGS', category: 'DEPOSITORY' },
        'Foreign Account': { accountType: 'CHECKING', category: 'DEPOSITORY' },
        'Term Deposit': { accountType: 'SAVINGS', category: 'DEPOSITORY' },
        'Other': { accountType: 'CHECKING', category: 'DEPOSITORY' },
      };

      const resolvedType = pickedType
        ? {
            accountType: typeMap[pickedType.id],
            category: categoryMap[pickedType.category],
          }
        : manualTypeMap[manualType];

      if (!resolvedType) {
        alert('Please select an account type');
        return;
      }

      const payload = {
        name: manualName.trim(),
        currency: manualCurrency,
        initialBalance: parseFloat(manualValue),
        provider: pickedInst?.badge || null,
        maskedNumber: manualMasked.trim() || null,
        accountType: resolvedType.accountType,
        category: resolvedType.category
      };

      await api.post(`/api/v1/environments/${environmentId}/accounts`, payload);

      // Reload accounts
      const updatedAccounts = await fetchAccounts(environmentId);
      setAccounts(updatedAccounts);
      window.dispatchEvent(new Event('accounts:updated'));

      // Reset form and close
      setManualName('');
      setManualValue('');
      setManualCurrency(currentEnvironment?.baseCurrency ?? 'PLN');
      setManualMasked('');
      setPickedType(null);
      setPickedInst(null);
      closeAll();
    } catch (error) {
      console.error('Failed to create account:', error);
      alert('Failed to create account. Please try again.');
    }
  };

  const openManual = () => { setIsInstOpen(false); setIsTypeOpen(false); setIsManualOpen(true); };

  const pickInstitution = (inst: Institution) => {
    setPickedInst(inst);
    setIsInstOpen(false);
    setIsTypeOpen(true);
  };

  const pickAccountType = (type: typeof ACCOUNT_TYPES[number]) => {
    setPickedType(type);
    setManualName(`${pickedInst?.badge ?? ''} ${type.label}`.trim());
    setIsTypeOpen(false);
    setIsManualOpen(true);
  };

  useEffect(() => {
    setOnAddAccount(() => setIsInstOpen(true));
    return () => setOnAddAccount(undefined);
  }, [setOnAddAccount]);

  return (
    <div className="flex flex-1 overflow-hidden bg-[#010810] font-manrope">
      
      {/* ── LEFT PANEL: Account Feed (50%) ── */}
      <div className="w-1/2 flex flex-col overflow-hidden border-r border-white/5">
        
        <div className="flex-1 overflow-y-auto no-scrollbar pt-10">
          {/* Net Worth Summary Chart */}
          <div className="px-8 mb-12">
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
              <div className="px-8 py-6 text-[#4e617d] text-sm text-center">
                {loading ? 'Loading accounts...' : 'No accounts yet. Click "Add Account" to get started.'}
              </div>
            ) : (
              categories.map(cat => {
                const items = computedAccounts.filter(a => a.category === cat);
                if (items.length === 0) return null;
                const isCollapsed = !!collapsed[cat];

                return (
                  <div key={cat} className="mb-8">
                    <div
                      className="px-8 py-3 flex items-center gap-2 group cursor-pointer select-none"
                      onClick={() => setCollapsed(prev => ({ ...prev, [cat]: !prev[cat] }))}
                    >
                      <span
                        className="material-symbols-outlined text-[18px] text-[#4e617d] transition-transform duration-200"
                        style={{ transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)' }}
                      >
                        expand_more
                      </span>
                      <h5 className="app-text-label !text-[#486e9e] group-hover:text-white transition-colors">
                        {cat}
                      </h5>
                      <span className="material-symbols-outlined text-[16px] text-[#486e9e] opacity-0 group-hover:opacity-100 transition-opacity ml-1">visibility</span>
                    </div>
                    
                    {!isCollapsed && (
                      <div className="">
                        {items.map(acc => (
                          <AccountListItem 
                            key={acc.id}
                            account={acc}
                            isSelected={selectedId === acc.id}
                            onClick={() => setSelectedId(acc.id)}
                            onEdit={(e) => { e.stopPropagation(); openEdit(acc); }}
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

      {/* ── RIGHT PANEL: Account Detail (50%) ── */}
      <div className="flex-1 flex flex-col overflow-y-auto no-scrollbar bg-[#020914]/40">
        {selectedAccount ? (
          <>
            {/* Account Detail Header & Visuals */}
            <AccountDetailView
              account={selectedAccount}
              activeRange={activeRange}
              onRangeChange={setActiveRange}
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

      {/* ── INSTITUTION PICKER MODAL ── */}
      {isInstOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) closeAll(); }}
        >
          <div className="bg-[#0a1425] border border-white/10 rounded-2xl p-8 w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-2xl">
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

            {/* 3-column grid */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              {POLISH_INSTITUTIONS.map((inst) => (
                <button
                  key={inst.id}
                  onClick={() => pickInstitution(inst)}
                  className="flex flex-col items-center justify-center py-6 px-3 rounded-xl bg-white/5 border border-white/8 hover:border-[#5b96f1]/40 hover:bg-white/10 transition-all group"
                >
                  {renderBankMark(inst)}
                </button>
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) closeAll(); }}
        >
          <div className="bg-[#0a1425] border border-white/10 rounded-2xl p-8 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] font-semibold tracking-[0.15em] text-[#486e9e] uppercase">
                Account Type
              </p>
              <button onClick={closeAll} className="text-[#486e9e] hover:text-white transition-colors">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <p className="text-[#4e617d] text-xs mb-6">
              What kind of account do you have at{' '}
              <span className="text-white font-medium">{pickedInst?.badge}</span>?
            </p>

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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) closeAll(); }}
        >
          <div className="bg-[#0a1425] border border-white/10 rounded-2xl p-8 w-full max-w-md shadow-2xl">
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
                  placeholder="e.g. Wallet, Savings..."
                  className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors"
                />
              </div>

              {/* Value */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[#486e9e] font-medium">Current value ({manualCurrency})</label>
                <input
                  type="number"
                  value={manualValue}
                  onChange={(e) => setManualValue(e.target.value)}
                  placeholder="0.00"
                  className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white text-sm placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors"
                />
              </div>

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

              {/* Type */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-[#486e9e] font-medium">Account type</label>
                {pickedType ? (
                  <div className="flex items-center gap-2.5 bg-white/5 border border-white/10 rounded-lg px-4 py-3">
                    <span
                      className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${pickedType.accent}22`, color: pickedType.accent }}
                    >
                      <span className="material-symbols-outlined text-[14px]">{pickedType.icon}</span>
                    </span>
                    <span className="text-white text-sm">{pickedType.label}</span>
                  </div>
                ) : (
                  <select
                    value={manualType}
                    onChange={(e) => setManualType(e.target.value)}
                    className="bg-[#0d1e35] border border-white/10 rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:border-[#5b96f1]/50 transition-colors"
                  >
                    {MANUAL_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                )}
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

      {/* ── EDIT ACCOUNT MODAL ── */}
      {isEditOpen && editAccount && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setIsEditOpen(false); }}
        >
          <div className="bg-[#0a1425] border border-white/10 rounded-2xl p-8 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <p className="text-[11px] font-semibold tracking-[0.15em] text-[#486e9e] uppercase">Edit Account</p>
              <button onClick={() => setIsEditOpen(false)} className="text-[#486e9e] hover:text-white transition-colors">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="flex flex-col gap-4">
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

              <div className="flex gap-3 mt-2">
                <button
                  onClick={handleDeleteAccount}
                  className="py-3 px-4 rounded-lg border border-[#ef4444]/30 text-[#ef4444] hover:bg-[#ef4444]/10 transition-all text-sm font-medium"
                >
                  Delete
                </button>
                <button
                  onClick={() => setIsEditOpen(false)}
                  className="flex-1 py-3 rounded-lg border border-white/10 text-[#486e9e] hover:text-white hover:border-white/20 transition-all text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  disabled={!editName.trim()}
                  className="flex-1 py-3 rounded-lg bg-[#5b96f1] hover:bg-[#4a7fd8] disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

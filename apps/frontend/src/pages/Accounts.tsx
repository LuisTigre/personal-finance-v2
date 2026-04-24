import React, { useEffect, useState } from 'react';
import PanelDivider from '../components/PanelDivider';
import NetWorthChartCard from '../components/Accounts/NetWorthChartCard';
import AccountListItem from '../components/Accounts/AccountListItem';
import AccountDetailView from '../components/Accounts/AccountDetailView';
import AccountTransactionFeed from '../components/Accounts/AccountTransactionFeed';
import type { AccountRecord, AccountTransaction, AccountSummaryData } from '../types/accounts';
import { useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { fetchAccounts } from '../api/accountService';
import api from '../api/client';
import { SUPPORTED_CURRENCIES, normalizeCurrency } from '../lib/currency';

// ─── High-Fidelity Mock Data (Polish context — placeholder until API is wired) ─
const SUMMARY_DATA: AccountSummaryData = {
  totalNetWorth: 48100,
  netWorthChange: 36.50,
  netWorthTrend: 'up',
  netWorthPath: "M0,90 L300,90 L360,60 L400,40",
  assets: 123127,
  assetsChange: 906.56,
  debt: 957.13,
  debtChange: 61.63,
  debtPath: "M0,110 L300,110 L360,110 L400,110",
};

const ACCOUNTS: AccountRecord[] = [
  {
    id: '1',
    name: 'PKO BP Credit Card',
    maskedNumber: '2524',
    connectionAge: '3 years ago',
    balance: 2983.14,
    limit: 14200,
    changePercent: 21.00,
    trend: 'up',
    sparklinePath: "M0,20 L50,20 L80,10 L100,10",
    detailChartPath: "M 0 100 L 400 100 L 700 100 L 900 20 L 1000 20",
    accountType: 'CREDIT_CARD',
    accountCategory: 'CREDIT_CARDS',
    currency: 'PLN',
    icon: 'credit_card',
    category: 'Credit cards'
  },
  {
    id: '2',
    name: "mBank Credit Card",
    maskedNumber: '1236',
    connectionAge: 'Manual account',
    balance: 1112.05,
    changePercent: 10.10,
    trend: 'up',
    sparklinePath: "M0,35 L40,35 L60,15 L100,35",
    detailChartPath: "M 0 100 L 300 100 L 600 60 L 800 10 L 1000 10",
    accountType: 'CREDIT_CARD',
    accountCategory: 'CREDIT_CARDS',
    currency: 'PLN',
    icon: 'payments',
    category: 'Credit cards'
  },
  {
    id: '3',
    name: "Santander Visa Card",
    maskedNumber: '1163',
    connectionAge: '2 years ago',
    balance: 955.41,
    changePercent: 7.07,
    trend: 'up',
    sparklinePath: "M0,30 L60,30 L100,30",
    detailChartPath: "M 0 100 L 600 100 L 900 40 L 1000 40",
    accountType: 'CREDIT_CARD',
    accountCategory: 'CREDIT_CARDS',
    currency: 'PLN',
    icon: 'credit_card',
    category: 'Credit cards'
  },
  {
    id: '4',
    name: "ING Savings Account",
    maskedNumber: '4688',
    connectionAge: 'Manual account',
    balance: 22034.00,
    changePercent: 82.43,
    trend: 'up',
    sparklinePath: "M0,30 L60,30 L80,10 L100,10",
    detailChartPath: "M 0 100 L 200 100 L 500 40 L 1000 30",
    accountType: 'SAVINGS',
    accountCategory: 'DEPOSITORY',
    currency: 'PLN',
    icon: 'account_balance',
    category: 'Depository'
  },
  {
    id: '5',
    name: "Pekao Main Account",
    maskedNumber: '1244',
    connectionAge: 'Manual account',
    balance: 13779.31,
    changePercent: 16.98,
    trend: 'up',
    sparklinePath: "M0,30 L60,30 L80,10 L100,10",
    detailChartPath: "M 0 100 L 400 100 L 800 20 L 1000 20",
    accountType: 'CHECKING',
    accountCategory: 'DEPOSITORY',
    currency: 'PLN',
    icon: 'payments',
    category: 'Depository'
  }
];

const TRANSACTIONS: AccountTransaction[] = [
  { id: 't1', date: '12 Gru 2025', merchant: 'Biedronka', amount: 120.69, category: 'Zakupy', categoryEmoji: '🛒', count: 1 },
  { id: 't2', date: '11 Gru 2025', merchant: 'PKP Intercity', amount: 89.00, category: 'Transport', categoryEmoji: '🚆' },
  { id: 't3', date: '10 Gru 2025', merchant: 'Żabka', amount: 26.12, category: 'Spożywcze', categoryEmoji: '🍃', count: 1 },
  { id: 't4', date: '9 Gru 2025', merchant: 'Allegro', amount: 199.00, category: 'Zakupy online', categoryEmoji: '📦', count: 1 },
];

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
  const [loading, setLoading] = useState(true);
  
  const selectedAccount = accounts.find(a => a.id === selectedId) || accounts[0];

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

  // Sync manual currency with environment's base currency
  useEffect(() => {
    if (currentEnvironment?.baseCurrency) {
      setManualCurrency(currentEnvironment.baseCurrency);
    }
  }, [currentEnvironment?.baseCurrency]);

  // Fetch accounts from backend
  useEffect(() => {
    const loadAccounts = async () => {
      try {
        const environmentId = currentEnvironmentId || '';
        if (!environmentId) return;
        const data = await fetchAccounts(environmentId);
        setAccounts(data);
        if (data.length > 0) {
          setSelectedId(data[0].id);
        }
      } catch (error) {
        console.error('Failed to load accounts:', error);
        // Fall back to empty state or keep mock data
        setAccounts([]);
      } finally {
        setLoading(false);
      }
    };

    loadAccounts();
  }, [currentEnvironmentId]);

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
            <NetWorthChartCard data={SUMMARY_DATA} />
          </div>

          {/* Account Lists grouped by section */}
          <div className="pb-32">
            {accounts.length === 0 ? (
              <div className="px-8 py-6 text-[#4e617d] text-sm text-center">
                {loading ? 'Loading accounts...' : 'No accounts yet. Click "Add Account" to get started.'}
              </div>
            ) : (
              categories.map(cat => {
                const items = accounts.filter(a => a.category === cat);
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
            <AccountDetailView account={selectedAccount} />

            {/* Transaction Feed Header */}
            <AccountTransactionFeed transactions={TRANSACTIONS} currency={selectedAccount.currency} />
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

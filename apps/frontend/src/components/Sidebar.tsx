import { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useSidebar } from '../contexts/SidebarContext';
import { useAuth } from '../contexts/AuthContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { useHeaderActions } from '../contexts/HeaderActionsContext';
import { fetchAccounts } from '../api/accountService';
import type { AccountRecord } from '../types/accounts';
import { formatMoney } from '../lib/currency';

// ─── Account data ────────────────────────────────────────────────────────────

const DOT_FOR_CATEGORY: Record<string, string> = {
  'Credit cards': 'blue',
  'Depository':   'cyan',
  'Investments':  'purple',
  'Debts':        'orange',
  'Owed to me':   'green',
};

const DOT: Record<string, string> = {
  blue:   'bg-[#007aff]',
  orange: 'bg-[#ff7e33]',
  cyan:   'bg-[#5ac8fa]',
  purple: 'bg-[#a78bfa]',
  green:  'bg-[#22c55e]',
};

export const NAV_ITEMS = [
  {
    to: '/', label: 'Dashboard', end: true,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2"/>
      </svg>
    ),
  },
  {
    to: '/transactions', label: 'Transactions', end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
      </svg>
    ),
  },
  {
    to: '/categories', label: 'Categories', end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
        <path d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
      </svg>
    ),
  },
  {
    to: '/accounts', label: 'Accounts', end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M3 10h18M7 15h1m4 0h1m-7 4h12a2 2 0 002-2V5a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
      </svg>
    ),
  },
  {
    to: '/goals', label: 'Goals', end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21a2 2 0 010 4H3m0-1v13z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
      </svg>
    ),
  },
  {
    to: '/recurrings', label: 'Recurrings', end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
      </svg>
    ),
  },
  {
    to: '/cashflow', label: 'Cash flow', end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414A1 1 0 0121 9.414V19a2 2 0 01-2 2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
      </svg>
    ),
  },
  {
    to: '/prices', label: 'Prices', end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
        <path d="M7 7h.01" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
      </svg>
    ),
  },
  {
    to: '/automation', label: 'Automation', end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="1 1 24 24">
        <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
        <circle cx="12" cy="12" r="3" strokeWidth="2" />
      </svg>
    ),
  },
];

function AccountRow({ name, balance, currency, dot }: { name: string; balance: number; currency: string; dot: string }) {
  const { isCollapsed } = useSidebar();
  const fmt = (n: number) => formatMoney(n, currency, { maximumFractionDigits: 0 });
  return (
    <div className={`flex items-center hover:bg-white/[0.03] rounded-lg transition-colors cursor-pointer group ${isCollapsed ? 'justify-center w-8 h-8 p-0' : 'justify-between px-3 py-[7px]'}`} title={isCollapsed ? name : undefined}>
      <div className="flex items-center gap-2.5 min-w-0">
        <span className={`rounded-full flex-shrink-0 ${DOT[dot]} ${isCollapsed ? 'w-2 h-2' : 'w-[6px] h-[6px]'}`} />
        {!isCollapsed && <span className="app-text-data !text-[#8a94a6] group-hover:text-white transition-colors truncate">{name}</span>}
      </div>
      {!isCollapsed && <span className="app-text-label !text-[#4e617d] ml-2 flex-shrink-0 font-extrabold">{fmt(balance)}</span>}
    </div>
  );
}

function SectionHeader({ label, isOpen, onToggle }: { label: string; isOpen: boolean; onToggle: () => void }) {
  const { isCollapsed } = useSidebar();
  if (isCollapsed) return null;
  return (
    <button 
      onClick={onToggle}
      className="flex items-center gap-1.5 px-3 py-2 w-full text-left hover:text-white transition-colors group"
    >
      <span className="app-text-label !text-[#8a94a6] group-hover:text-white">{label}</span>
      <svg className={`w-3 h-3 text-[#4e617d] transition-transform duration-200 group-hover:text-white ${!isOpen ? '-rotate-90' : ''}`} fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd"/>
      </svg>
    </button>
  );
}



export default function Sidebar() {
  const { pathname } = useLocation();
  const { isCollapsed } = useSidebar();
  const { currentEnvironmentId } = useEnvironment();
  const { onSearch } = useHeaderActions();
  const [searchQuery, setSearchQuery] = useState('');
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    credit: true,
    depository: true,
    investment: false,
    debts: true,
    owed: true,
  });
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);

  useEffect(() => {
    const loadAccounts = () => {
      if (!currentEnvironmentId) {
        setAccounts([]);
        return;
      }

      fetchAccounts(currentEnvironmentId).then(setAccounts).catch(() => {});
    };

    loadAccounts();

    const handleAccountsUpdated = () => {
      loadAccounts();
    };

    window.addEventListener('accounts:updated', handleAccountsUpdated);

    return () => {
      window.removeEventListener('accounts:updated', handleAccountsUpdated);
    };
  }, [currentEnvironmentId]);

  const creditCards  = accounts.filter(a => a.category === 'Credit cards');
  const depository   = accounts.filter(a => a.category === 'Depository');
  const investments  = accounts.filter(a => a.category === 'Investments');
  const debts        = accounts.filter(a => a.category === 'Debts');
  const owedToMe     = accounts.filter(a => a.category === 'Owed to me');

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    onSearch?.(value);
  };

  const toggleSection = (id: string) => {
    setOpenSections(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside className={`flex-shrink-0 bg-[#050b14] border-r border-white/[0.05] flex flex-col font-manrope overflow-hidden transition-all duration-300 ${isCollapsed ? 'w-[68px]' : 'w-64'}`}>
      
      {/* Removed EnvironmentSwitcher from top as requested */}

      {!isCollapsed && (
        <div className="px-3 pt-3 pb-4">
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8a94a6]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
            </svg>
            <input
              type="text"
              placeholder="Search"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full bg-white/[0.03] border border-white/10 rounded-lg py-[9px] pl-9 pr-3 app-text-data text-white placeholder-[#8a94a6] focus:outline-none focus:ring-1 focus:ring-[#5b96f1]/40 transition-all font-medium"
            />
          </div>
        </div>
      )}

      <nav className={`flex-shrink-0 space-y-0.5 mb-6 ${isCollapsed ? 'px-2 items-center' : 'px-1.5'}`}>
        {NAV_ITEMS.map(({ to, label, end, icon }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center rounded-lg transition-all
               ${isCollapsed ? 'justify-center w-10 h-10 p-0 mx-auto' : 'gap-3 px-3 py-[10px] w-full app-text-title'}
               ${isActive || (to === '/transactions' && pathname.startsWith('/transactions-v2')) ? 'bg-[#5b96f1] !text-black' : '!text-[#8a94a6] hover:text-white hover:bg-white/[0.05]'}`
            }
          >
            {icon}
            {!isCollapsed && label}
          </NavLink>
        ))}
      </nav>

      <div className={`flex-1 overflow-y-auto ${isCollapsed ? 'px-0 items-center overflow-x-hidden' : 'px-1.5'}`}>
        {!isCollapsed && <p className="app-text-label !text-[#4e617d] px-3 mb-2">My Accounts</p>}

        {(creditCards.length > 0 || isCollapsed) && (
          <>
            <SectionHeader label="Credit cards" isOpen={openSections.credit} onToggle={() => toggleSection('credit')} />
            {(openSections.credit || isCollapsed) && (
              <div className={`mb-3 flex flex-col ${isCollapsed ? 'items-center gap-2' : ''}`}>
                {creditCards.map(a => <AccountRow key={a.id} name={a.name} balance={a.balance} currency={a.currency} dot={DOT_FOR_CATEGORY['Credit cards']} />)}
              </div>
            )}
          </>
        )}

        {(depository.length > 0 || isCollapsed) && (
          <>
            <SectionHeader label="Depository" isOpen={openSections.depository} onToggle={() => toggleSection('depository')} />
            {(openSections.depository || isCollapsed) && (
              <div className={`mb-3 flex flex-col ${isCollapsed ? 'items-center gap-2' : ''}`}>
                {depository.map(a => <AccountRow key={a.id} name={a.name} balance={a.balance} currency={a.currency} dot={DOT_FOR_CATEGORY['Depository']} />)}
              </div>
            )}
          </>
        )}

        {(investments.length > 0 || isCollapsed) && (
          <>
            <SectionHeader label="Investments" isOpen={openSections.investment} onToggle={() => toggleSection('investment')} />
            {(openSections.investment || isCollapsed) && (
              <div className={`mb-3 flex flex-col ${isCollapsed ? 'items-center gap-2' : ''}`}>
                {investments.map(a => <AccountRow key={a.id} name={a.name} balance={a.balance} currency={a.currency} dot={DOT_FOR_CATEGORY['Investments']} />)}
              </div>
            )}
          </>
        )}

        {debts.length > 0 && (
          <>
            <SectionHeader label="Debts" isOpen={openSections.debts} onToggle={() => toggleSection('debts')} />
            {(openSections.debts || isCollapsed) && (
              <div className={`mb-3 flex flex-col ${isCollapsed ? 'items-center gap-2' : ''}`}>
                {debts.map(a => <AccountRow key={a.id} name={a.name} balance={a.balance} currency={a.currency} dot={DOT_FOR_CATEGORY['Debts']} />)}
              </div>
            )}
          </>
        )}

        {owedToMe.length > 0 && (
          <>
            <SectionHeader label="Owed to me" isOpen={openSections.owed} onToggle={() => toggleSection('owed')} />
            {(openSections.owed || isCollapsed) && (
              <div className={`mb-3 flex flex-col ${isCollapsed ? 'items-center gap-2' : ''}`}>
                {owedToMe.map(a => <AccountRow key={a.id} name={a.name} balance={a.balance} currency={a.currency} dot={DOT_FOR_CATEGORY['Owed to me']} />)}
              </div>
            )}
          </>
        )}
      </div>

    </aside>
  );
}

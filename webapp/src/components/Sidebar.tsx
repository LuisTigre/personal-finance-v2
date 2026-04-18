import { NavLink } from 'react-router-dom';
import { useEnvironment } from '../contexts/EnvironmentContext';
import EnvironmentSelector from './Sidebar/EnvironmentSelector';

// ─── Account data ────────────────────────────────────────────────────────────
const CREDIT_CARDS = [
  { name: 'Freedom Unlimited®',     balance: '$850',   dot: 'blue' },
  { name: 'Freedom Flex®',          balance: '$41',    dot: 'blue' },
  { name: 'Sapphire Preferred®',    balance: '$24',    dot: 'blue' },
  { name: 'Citi Double Cash® Card', balance: '$15',    dot: 'blue' },
  { name: 'Ink Business Unlimited®',balance: '$15',    dot: 'blue' },
  { name: 'AMEX Gold Card',         balance: '$12',    dot: 'blue' },
  { name: 'Discover it chrome Card',balance: '$0',     dot: 'orange' },
];

const DEPOSITORY = [
  { name: 'Emergency Fund',         balance: '$15,527', dot: 'cyan' },
  { name: 'SoFi Savings',           balance: '$10,741', dot: 'cyan' },
  { name: "School's First Checking",balance: '$218',    dot: 'cyan' },
  { name: 'SoFi Checking',          balance: '$100',    dot: 'cyan' },
  { name: "School's First Savings", balance: '$83',     dot: 'cyan' },
];

// ─── Color map for account dots ───────────────────────────────────────────────
const DOT: Record<string, string> = {
  blue:   'bg-[#007aff]',
  orange: 'bg-[#ff7e33]',
  cyan:   'bg-[#5ac8fa]',
};

// ─── Nav items ────────────────────────────────────────────────────────────────
const NAV_ITEMS = [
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
    to: '/goals', label: 'Goals', end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21a2 2 0 010 4H3m0-1v13z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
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
    to: '/accounts', label: 'Accounts', end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M3 10h18M7 15h1m4 0h1m-7 4h12a2 2 0 002-2V5a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
      </svg>
    ),
  },
  {
    to: '/investments', label: 'Investments', end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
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
    to: '/recurrings', label: 'Recurrings', end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
      </svg>
    ),
  },
];

// ─── Sub-components ───────────────────────────────────────────────────────────
function AccountRow({ name, balance, dot }: { name: string; balance: string; dot: string }) {
  return (
    <div className="flex items-center justify-between px-3 py-[7px] hover:bg-white/[0.03] rounded-lg transition-colors cursor-pointer group">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className={`w-[6px] h-[6px] rounded-full flex-shrink-0 ${DOT[dot]}`} />
        <span className="app-text-data !text-[#8a94a6] group-hover:text-white transition-colors truncate">{name}</span>
      </div>
      <span className="app-text-label !text-[#4e617d] ml-2 flex-shrink-0 font-extrabold">{balance}</span>
    </div>
  );
}

function SectionHeader({ label }: { label: string }) {
  return (
    <button className="flex items-center gap-1.5 px-3 py-2 w-full text-left hover:text-white transition-colors group">
      <span className="app-text-label !text-[#8a94a6] group-hover:text-white">{label}</span>
      <svg className="w-3 h-3 text-[#4e617d] group-hover:text-white" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd"/>
      </svg>
    </button>
  );
}

// ─── Main Sidebar ─────────────────────────────────────────────────────────────
export default function Sidebar() {
  return (
    <aside className="w-64 flex-shrink-0 bg-[#050b14] border-r border-white/[0.05] flex flex-col font-manrope overflow-hidden">

      {/* Search Bar */}
      <div className="px-3 pt-5 pb-4">
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8a94a6]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
          </svg>
          <input
            type="text"
            placeholder="Search"
            className="w-full bg-white/[0.03] border border-white/10 rounded-lg py-[9px] pl-9 pr-3 app-text-data text-white placeholder-[#8a94a6] focus:outline-none focus:ring-1 focus:ring-[#5b96f1]/40 transition-all font-medium"
          />
        </div>
      </div>

      <EnvironmentSelector />

      {/* Primary Nav */}
      <nav className="flex-shrink-0 px-1.5 space-y-0.5 mb-6">
        {NAV_ITEMS.map(({ to, label, end, icon }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-[10px] rounded-lg app-text-title transition-all
               ${isActive
                 ? 'bg-[#5b96f1] !text-black'
                 : '!text-[#8a94a6] hover:text-white hover:bg-white/[0.05]'
               }`
            }
          >
            {icon}
            {label}
          </NavLink>
        ))}
      </nav>

      {/* My Accounts Section */}
      <div className="flex-1 overflow-y-auto px-1.5">
        {/* Section Title */}
        <p className="app-text-label !text-[#4e617d] px-3 mb-2">
          My Accounts
        </p>

        {/* Credit Cards */}
        <SectionHeader label="Credit cards" />
        <div className="mb-3">
          {CREDIT_CARDS.map((a) => (
            <AccountRow key={a.name} {...a} />
          ))}
        </div>

        {/* Depository */}
        <SectionHeader label="Depository" />
        <div className="mb-3">
          {DEPOSITORY.map((a) => (
            <AccountRow key={a.name} {...a} />
          ))}
        </div>

        {/* Investment (collapsed) */}
        <button className="flex items-center gap-1.5 px-3 py-2 w-full text-left hover:text-white transition-colors group">
          <span className="app-text-label !text-[#8a94a6] group-hover:text-white">Investment</span>
          <svg className="w-3 h-3 text-[#4e617d] -rotate-90 group-hover:text-white" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd"/>
          </svg>
        </button>
      </div>

      {/* Footer */}
      <div className="flex-shrink-0 px-1.5 pt-2 pb-3 border-t border-white/[0.05] space-y-0.5">
        <a href="#" className="flex items-center gap-3 px-3 py-[9px] rounded-lg app-text-title !text-[#ff7e33] hover:bg-white/[0.04] transition-all">
          <span className="text-[16px]">🔥</span>
          Start here
        </a>
        <a href="#" className="flex items-center gap-3 px-3 py-[9px] rounded-lg app-text-title transition-all !text-[#8a94a6] hover:text-white hover:bg-white/[0.04] !font-medium">
          <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
          </svg>
          Get help
        </a>
        <a href="#" className="flex items-center gap-3 px-3 py-[9px] rounded-lg app-text-title transition-all !text-[#8a94a6] hover:text-white hover:bg-white/[0.04] !font-medium">
          <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
            <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
          </svg>
          Settings
        </a>
      </div>

    </aside>
  );
}

import { useState, useRef, useEffect } from 'react';

export interface VixuzHeaderSummary {
  income: string;
  spent: string;
  balance: string;
  balancePositive?: boolean;
}

interface VixuzHeaderProps {
  userName?: string;
  userInitial?: string;
  summary?: VixuzHeaderSummary;
  onSearch?: (query: string) => void;
  onAddTransaction?: () => void;
  onSettings?: () => void;
  searchValue?: string;
}

// ── SVG helpers ──────────────────────────────────────────────────────────────
function IconSettings() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>
    </svg>
  );
}
function IconSignOut() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
      <polyline points="16 17 21 12 16 7"/>
      <line x1="21" y1="12" x2="9" y2="12"/>
    </svg>
  );
}
function IconChevronLeft() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6"/>
    </svg>
  );
}
function IconCheck() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

// ── Dropdown ─────────────────────────────────────────────────────────────────
function AvatarDropdown({
  open,
  userName,
  userInitial,
  onClose,
  onSettings,
}: {
  open: boolean;
  userName: string;
  userInitial: string;
  onClose: () => void;
  onSettings?: () => void;
}) {
  const [wsOpen, setWsOpen] = useState(false);
  const [activeWs, setActiveWs] = useState<'personal' | 'negocio'>('personal');

  if (!open) return null;

  const workspaces = [
    { id: 'personal' as const, label: 'Personal', color: '#3b82f6' },
    { id: 'negocio'  as const, label: 'Negócio',  color: '#10b981' },
  ];
  const currentWs = workspaces.find((w) => w.id === activeWs)!;

  function item(icon: React.ReactNode, label: string, danger = false, onClick?: () => void) {
    return (
      <div
        onClick={onClick ?? onClose}
        className="flex items-center gap-[10px] px-4 py-[10px] text-[13px] cursor-pointer transition-colors duration-100"
        style={{ color: danger ? '#f85149' : '#e6edf3' }}
        onMouseEnter={(e) => ((e.currentTarget as HTMLDivElement).style.background = '#21262d')}
        onMouseLeave={(e) => ((e.currentTarget as HTMLDivElement).style.background = '')}
      >
        {icon}
        {label}
      </div>
    );
  }

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-[190]" onClick={onClose} />

      {/* Menu */}
      <div
        className="absolute top-[calc(100%+8px)] right-0 z-[200] overflow-hidden"
        style={{
          width: 210,
          background: '#1c2128',
          border: '1px solid #30363d',
          borderRadius: 12,
          boxShadow: '0 8px 32px rgba(0,0,0,.55)',
          animation: 'vixDropIn .15s ease',
        }}
      >
        <style>{`@keyframes vixDropIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}`}</style>

        {/* Header */}
        <div className="flex items-center gap-[10px] px-4 py-3 border-b border-[#21262d]">
          <div
            className="flex items-center justify-center rounded-full text-white font-bold shrink-0"
            style={{ width: 30, height: 30, background: 'linear-gradient(135deg,#3b82f6,#6366f1)', fontSize: 12 }}
          >
            {userInitial}
          </div>
          <div>
            <div className="font-semibold text-[14px] text-[#e6edf3]">{userName}</div>
            <div className="text-[11px] text-[#7d8590]">luis@email.com</div>
          </div>
        </div>

        {/* Workspace compact row */}
        <div
          className="flex items-center gap-2 px-4 py-2 cursor-pointer border-b border-[#21262d] transition-colors duration-100"
          onClick={() => setWsOpen((v) => !v)}
          onMouseEnter={(e) => ((e.currentTarget as HTMLDivElement).style.background = '#21262d')}
          onMouseLeave={(e) => ((e.currentTarget as HTMLDivElement).style.background = '')}
        >
          <div className="w-2 h-2 rounded-full shrink-0" style={{ background: currentWs.color }} />
          <span className="flex-1 text-[13px] font-medium text-[#e6edf3]">{currentWs.label}</span>
          <span
            className="text-[#7d8590] flex items-center transition-transform duration-150"
            style={{ transform: wsOpen ? 'rotate(-90deg)' : 'none' }}
          >
            <IconChevronLeft />
          </span>
        </div>

        {/* Workspace flyout */}
        {wsOpen && (
          <div className="bg-[#161b22]">
            {workspaces.map((ws) => (
              <div
                key={ws.id}
                className="flex items-center gap-[9px] pl-6 pr-4 py-[7px] cursor-pointer transition-colors duration-100"
                onClick={() => { setActiveWs(ws.id); setWsOpen(false); }}
                onMouseEnter={(e) => ((e.currentTarget as HTMLDivElement).style.background = '#21262d')}
                onMouseLeave={(e) => ((e.currentTarget as HTMLDivElement).style.background = '')}
              >
                <div className="w-[7px] h-[7px] rounded-full shrink-0" style={{ background: ws.color }} />
                <span className="flex-1 text-[12.5px] font-medium text-[#e6edf3]">{ws.label}</span>
                {activeWs === ws.id && <span style={{ color: '#5b96f1' }}><IconCheck /></span>}
              </div>
            ))}
          </div>
        )}

        {item(<IconSettings />, 'Settings', false, () => { onClose(); onSettings?.(); })}
        <div className="h-px bg-[#21262d] mx-0 my-[2px]" />
        {item(<IconSignOut />, 'Sign out', true)}
      </div>
    </>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function VixuzHeader({
  userName = 'Luís',
  userInitial = 'L',
  summary,
  onSearch,
  onAddTransaction,
  onSettings,
  searchValue = '',
}: VixuzHeaderProps) {
  const [searchQuery, setSearchQuery] = useState(searchValue);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const avatarRef = useRef<HTMLDivElement>(null);

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    setSearchQuery(e.target.value);
    onSearch?.(e.target.value);
  }

  // Close dropdown on outside scroll
  useEffect(() => {
    if (!dropdownOpen) return;
    const close = () => setDropdownOpen(false);
    window.addEventListener('scroll', close, true);
    return () => window.removeEventListener('scroll', close, true);
  }, [dropdownOpen]);

  return (
    <div className="shrink-0 font-manrope bg-[#010810]">
      {/* ── TOPBAR ── */}
      <div
        className="flex items-center relative"
        style={{ padding: '18px 12px 14px' }}   /* ← mais altura */
      >
        {/* Logo */}
        <span
          className="shrink-0 font-black select-none"
          style={{ fontSize: 20, letterSpacing: '-1px' }}
        >
          <span className="text-white">Vix</span>
          <span style={{ color: '#5b96f1' }}>uz</span>
        </span>

        {/* Title — absolutely centred */}
        <div
          className="absolute left-1/2 -translate-x-1/2 text-white font-semibold select-none"
          style={{ fontSize: 14, letterSpacing: '-0.2px' }}
        >
          Transactions
        </div>

        {/* Right cluster */}
        <div className="flex items-center gap-2 ml-auto">
          {/* + button */}
          <button
            onClick={onAddTransaction}
            className="flex items-center justify-center rounded-full shrink-0 cursor-pointer transition-colors duration-150"
            style={{
              width: 28,
              height: 28,
              background: '#1c2128',
              border: '1px solid #30363d',
              color: '#7d8590',
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = '#5b96f1';
              (e.currentTarget as HTMLButtonElement).style.color = '#5b96f1';
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = '#30363d';
              (e.currentTarget as HTMLButtonElement).style.color = '#7d8590';
            }}
            title="Add transaction"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width={13} height={13}>
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>

          {/* Avatar + dropdown */}
          <div className="relative" ref={avatarRef}>
            <div
              onClick={() => setDropdownOpen((v) => !v)}
              className="flex items-center justify-center rounded-full font-bold cursor-pointer select-none"
              style={{
                width: 34,
                height: 34,
                background: 'linear-gradient(135deg, #3b82f6, #6366f1)',
                border: dropdownOpen ? '2px solid #5b96f1' : '2px solid #21262d',
                fontSize: 13,
                color: '#fff',
                transition: 'border-color .15s',
              }}
              title={userName}
            >
              {userInitial}
            </div>

            {/* Status dot */}
            <div
              className="absolute rounded-full pointer-events-none"
              style={{
                width: 8,
                height: 8,
                background: '#5b96f1',
                border: '2px solid #010810',
                bottom: 0,
                right: 0,
              }}
            />

            {/* Dropdown menu */}
            <AvatarDropdown
              open={dropdownOpen}
              userName={userName}
              userInitial={userInitial}
              onClose={() => setDropdownOpen(false)}
              onSettings={onSettings}
            />
          </div>
        </div>
      </div>

      {/* ── SUMMARY ROW ── */}
      {summary && (
        <div
          className="grid"
          style={{ gridTemplateColumns: '1fr 1px 1fr 1px 1fr', padding: '10px 0 14px' }}
        >
          <div className="text-center px-1">
            <div className="uppercase text-white/40 mb-[3px]" style={{ fontSize: 9.5, letterSpacing: 0.5 }}>Income</div>
            <div className="font-bold tabular-nums" style={{ fontSize: 13.5, color: '#22c55e' }}>{summary.income}</div>
          </div>
          <div className="bg-white/10 my-1" />
          <div className="text-center px-1">
            <div className="uppercase text-white/40 mb-[3px]" style={{ fontSize: 9.5, letterSpacing: 0.5 }}>Spent</div>
            <div className="font-bold tabular-nums" style={{ fontSize: 13.5, color: '#f85149' }}>{summary.spent}</div>
          </div>
          <div className="bg-white/10 my-1" />
          <div className="text-center px-1">
            <div className="uppercase text-white/40 mb-[3px]" style={{ fontSize: 9.5, letterSpacing: 0.5 }}>Balance</div>
            <div
              className="font-bold tabular-nums"
              style={{ fontSize: 13.5, color: summary.balancePositive === false ? '#f85149' : '#22c55e' }}
            >
              {summary.balance}
            </div>
          </div>
        </div>
      )}

      {/* ── SEARCH ── */}
      <div className="px-[6px] pb-[10px]">
        <div
          className="flex items-center gap-2 rounded-lg"
          style={{ background: '#161b22', border: '1px solid #21262d', padding: '8px 10px' }}
        >
          <span className="flex items-center shrink-0 text-white/30">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width={15} height={15}>
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Search transactions…"
            className="flex-1 bg-transparent border-none outline-none text-white font-manrope placeholder-white/30"
            style={{ fontSize: 13.5 }}
          />
          <button className="bg-transparent border-none text-white/30 cursor-pointer p-0 flex items-center transition-colors duration-150 hover:text-[#5b96f1]">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width={17} height={17}>
              <line x1="4" y1="6" x2="20" y2="6" />
              <line x1="8" y1="12" x2="16" y2="12" />
              <line x1="11" y1="18" x2="13" y2="18" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';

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
  searchValue?: string;
}

export default function VixuzHeader({
  userName = 'Luís',
  userInitial = 'L',
  summary,
  onSearch,
  onAddTransaction,
  searchValue = '',
}: VixuzHeaderProps) {
  const [searchQuery, setSearchQuery] = useState(searchValue);

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    setSearchQuery(e.target.value);
    onSearch?.(e.target.value);
  }

  return (
    <div className="shrink-0 font-manrope">
      {/* ── TOPBAR ── */}
      <div
        className="flex items-center relative"
        style={{ padding: '14px 10px 10px' }}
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
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              width={13}
              height={13}
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>

          {/* Avatar */}
          <div className="relative">
            <div
              className="flex items-center justify-center rounded-full font-bold cursor-pointer select-none transition-colors duration-150"
              style={{
                width: 34,
                height: 34,
                background: 'linear-gradient(135deg, #3b82f6, #6366f1)',
                border: '2px solid #21262d',
                fontSize: 13,
                color: '#fff',
              }}
              title={userName}
            >
              {userInitial}
            </div>
            {/* Status dot */}
            <div
              className="absolute rounded-full"
              style={{
                width: 8,
                height: 8,
                background: '#5b96f1',
                border: '2px solid #010810',
                bottom: 0,
                right: 0,
              }}
            />
          </div>
        </div>
      </div>

      {/* ── SUMMARY ROW ── */}
      {summary && (
        <div
          className="grid"
          style={{
            gridTemplateColumns: '1fr 1px 1fr 1px 1fr',
            padding: '10px 0 14px',
          }}
        >
          <div className="text-center px-1">
            <div
              className="uppercase text-white/40 mb-[3px]"
              style={{ fontSize: 9.5, letterSpacing: 0.5 }}
            >
              Income
            </div>
            <div
              className="font-bold tabular-nums"
              style={{ fontSize: 13.5, color: '#22c55e' }}
            >
              {summary.income}
            </div>
          </div>

          <div className="bg-white/10 my-1" />

          <div className="text-center px-1">
            <div
              className="uppercase text-white/40 mb-[3px]"
              style={{ fontSize: 9.5, letterSpacing: 0.5 }}
            >
              Spent
            </div>
            <div
              className="font-bold tabular-nums"
              style={{ fontSize: 13.5, color: '#f85149' }}
            >
              {summary.spent}
            </div>
          </div>

          <div className="bg-white/10 my-1" />

          <div className="text-center px-1">
            <div
              className="uppercase text-white/40 mb-[3px]"
              style={{ fontSize: 9.5, letterSpacing: 0.5 }}
            >
              Balance
            </div>
            <div
              className="font-bold tabular-nums"
              style={{
                fontSize: 13.5,
                color:
                  summary.balancePositive === false ? '#f85149' : '#22c55e',
              }}
            >
              {summary.balance}
            </div>
          </div>
        </div>
      )}

      {/* ── SEARCH ── */}
      <div className="px-[6px] pb-[10px] shrink-0">
        <div
          className="flex items-center gap-2 rounded-lg"
          style={{
            background: '#161b22',
            border: '1px solid #21262d',
            padding: '8px 10px',
          }}
        >
          {/* Search icon */}
          <span className="flex items-center shrink-0 text-white/30">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              width={15}
              height={15}
            >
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

          {/* Filter icon */}
          <button className="bg-transparent border-none text-white/30 cursor-pointer p-0 flex items-center transition-colors duration-150 hover:text-[#5b96f1]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              width={17}
              height={17}
            >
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

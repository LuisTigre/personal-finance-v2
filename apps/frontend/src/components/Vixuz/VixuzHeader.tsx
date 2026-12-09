/**
 * VixuzHeader — Activity page header block: summary (income / spent / balance)
 * and search. The top bar (logo, title, add, profile) is the global VixuzTopBar.
 */
import { useState } from 'react';

export interface VixuzHeaderSummary {
  income: string;
  spent: string;
  balance: string;
  balancePositive?: boolean;
}

interface VixuzHeaderProps {
  summary?: VixuzHeaderSummary;
  onSearch?: (query: string) => void;
  searchValue?: string;
}

export default function VixuzHeader({ summary, onSearch, searchValue = '' }: VixuzHeaderProps) {
  const [searchQuery, setSearchQuery] = useState(searchValue);

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    setSearchQuery(e.target.value);
    onSearch?.(e.target.value);
  }

  return (
    <div className="shrink-0 font-manrope bg-[#010810]">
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

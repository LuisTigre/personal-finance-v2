import { useState, useRef, useEffect } from 'react';
import type { Transaction, TransactionGroup } from '../data/transactions';

// ─── All available categories ─────────────────────────────────────────────────
const CATEGORIES = [
  { label: 'FOOD', emoji: '🍔', cls: 'bg-cat-food/15 text-cat-food' },
  { label: 'GROCERIES', emoji: '🛒', cls: 'bg-cat-groceries/15 text-cat-groceries' },
  { label: 'COFFEE', emoji: '☕', cls: 'bg-cat-coffee/15 text-cat-coffee' },
  { label: 'HEALTH', emoji: '💪', cls: 'bg-cat-health/15 text-cat-health' },
  { label: 'SUBSCRIPTIONS', emoji: '💳', cls: 'bg-cat-subs/15 text-cat-subs' },
  { label: 'SHOPPING', emoji: '🛍️', cls: 'bg-cat-shops/15 text-cat-shops' },
  { label: 'CAR', emoji: '🚗', cls: 'bg-cat-car/15 text-cat-car' },
  { label: 'GAS & TOLLS', emoji: '⛽', cls: 'bg-cat-gas/15 text-cat-gas' },
  { label: 'TRAVEL & VACATION', emoji: '✈️', cls: 'bg-cat-travel/15 text-cat-travel' },
  { label: 'DONATIONS', emoji: '🤝', cls: 'bg-cat-donations/15 text-cat-donations' },
  { label: 'ENTERTAINMENT', emoji: '🍿', cls: 'bg-cat-subs/15 text-cat-subs' },
  { label: 'INSURANCE', emoji: '☂️', cls: 'bg-cat-health/15 text-cat-health' },
  { label: 'DATES', emoji: '📅', cls: 'bg-cat-travel/15 text-cat-travel' },
];

// ─── Props ────────────────────────────────────────────────────────────────────
interface Props {
  groups: TransactionGroup[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCategoryChange?: (id: string, category: string, categoryEmoji: string, categoryClass: string) => void;
}

export default function TransactionFeed({ groups, selectedId, onSelect, onCategoryChange }: Props) {
  return (
    <div className="flex flex-col w-full h-full overflow-hidden">

      {/* ── Scrollable Transaction List ── */}
      <div className="flex-1 overflow-y-auto">
        {groups.map((group) => (
          <div key={group.dateLabel}>
            {/* Date Group Header */}
            <div className="text-[10px] font-extrabold text-[#4e617d] uppercase tracking-[1.2px] px-5 pt-5 pb-2">
              {group.dateLabel}
            </div>

            {/* Rows */}
            {group.items.map((tx) => (
              <Row
                key={tx.id}
                tx={tx}
                isSelected={tx.id === selectedId}
                onSelect={onSelect}
                onCategoryChange={onCategoryChange}
              />
            ))}
          </div>
        ))}

        <div className="h-20" />
      </div>

      {/* ── Bottom Section (Summary + Selection Toolbar) ── */}
      <div className="flex-shrink-0 relative bg-[#080b14] border-t border-[#1e293b]">

        {/* Floating Selection Toolbar (appears when any row is selected) */}
        {selectedId && (
          <div className="absolute left-1/2 -translate-x-1/2 -top-12 z-40">
            <div className="bg-[#0a1425] border border-[#1e293b] rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] px-4 py-2.5 flex items-center gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <span className="text-[13px] font-bold text-white whitespace-nowrap px-1">
                1 selected
              </span>

              <div className="flex items-center gap-2">
                <BulkAction icon="pie_chart" label="Category" />
                <BulkAction icon="sell" label="Tag" />
                <BulkAction icon="flag" label="Goal" />
                <button className="w-8 h-8 rounded-lg border border-[#1e293b] flex items-center justify-center text-[#4e617d] hover:text-white hover:bg-white/5 transition-all">
                  <span className="material-symbols-outlined text-[18px]">more_horiz</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Stats Summary Area */}
        <div className="flex items-center justify-around px-8 pt-7 pb-6 select-none">
          <Stat label="Total Income" value="$8,171" color="text-[#22c55e]" />
          <Stat label="Total Spent" value="$5,636" color="text-text-main" />
          <Stat label="Over Budget" value="$3,394" color="text-[#ef4444]" />
        </div>
      </div>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function BulkAction({ icon, label }: { icon: string; label: string }) {
  return (
    <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#1e293b] text-[12px] font-bold text-white hover:bg-white/5 transition-all">
      <span className="material-symbols-outlined text-[16px] text-[#4e617d]">{icon}</span>
      {label}
    </button>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className={`text-[17px] font-bold tabular-nums ${color}`}>
        {value}
      </div>
      <div className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[1.5px]">
        {label}
      </div>
    </div>
  );
}

// ─── Category Picker Dropdown ─────────────────────────────────────────────────
interface PickerProps {
  onSelect: (label: string, emoji: string, cls: string) => void;
  onClear: () => void;
  onClose: () => void;
}

function CategoryPicker({ onSelect, onClear, onClose }: PickerProps) {
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    // slight delay so the click that opened it doesn't immediately close it
    const t = setTimeout(() => document.addEventListener('mousedown', handle), 10);
    return () => { clearTimeout(t); document.removeEventListener('mousedown', handle); };
  }, [onClose]);

  const filtered = CATEGORIES.filter((c) =>
    c.label.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div
      ref={ref}
      className="absolute z-50 top-full left-0 mt-1 w-52 bg-[#0d1625] border border-[#1e293b] rounded-xl shadow-2xl overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Search */}
      <div className="px-3 pt-3 pb-2">
        <div className="flex items-center gap-2 bg-white/[0.04] border border-[#1e293b] rounded-lg px-2.5 py-1.5">
          <span className="material-symbols-outlined text-[14px] text-[#4e617d]">search</span>
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search..."
            className="flex-1 bg-transparent text-[12px] text-white placeholder-[#2d3b4f] outline-none"
          />
        </div>
      </div>

      {/* Clear */}
      <button
        onClick={() => { onClear(); }}
        className="w-full flex items-center gap-2 px-3 py-2 text-[12px] text-[#4e617d] hover:bg-white/[0.04] hover:text-white transition-colors"
      >
        <span className="material-symbols-outlined text-[13px]">cancel</span>
        Clear category
      </button>

      <div className="border-t border-[#1e293b]" />

      {/* List */}
      <div className="max-h-48 overflow-y-auto py-1">
        {filtered.length === 0 && (
          <p className="text-[11px] text-[#2d3b4f] text-center py-3">No results</p>
        )}
        {filtered.map((cat) => (
          <button
            key={cat.label}
            onClick={() => onSelect(cat.label, cat.emoji, cat.cls)}
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-white/[0.04] transition-colors"
          >
            <span className={`category-tag ${cat.cls}`}>
              {cat.emoji} {cat.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Individual Row ───────────────────────────────────────────────────────────
function Row({
  tx,
  isSelected,
  onSelect,
  onCategoryChange,
}: {
  tx: Transaction;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onCategoryChange?: (id: string, category: string, categoryEmoji: string, categoryClass: string) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);

  function handleCategoryClick(e: React.MouseEvent) {
    e.stopPropagation(); // don't select the row
    setPickerOpen((o) => !o);
  }

  function handleSelect(label: string, emoji: string, cls: string) {
    onCategoryChange?.(tx.id, label, emoji, cls);
    setPickerOpen(false);
  }

  function handleClear() {
    onCategoryChange?.(tx.id, '', '', '');
    setPickerOpen(false);
  }

  return (
    <div
      onClick={() => onSelect(tx.id)}
      className={`
        grid items-center px-4 py-[9px] border-b border-white/[0.025]
        cursor-pointer select-none transition-colors duration-100
        ${isSelected
          ? 'bg-[#162442] border-l-[3px] border-l-[#4e96f1] pl-[13px]'
          : 'hover:bg-white/[0.025]'
        }
      `}
      style={{ gridTemplateColumns: '20px 1fr 132px 72px' }}
    >
      {/* Col 1 — Checkbox */}
      <div className={`
        w-[15px] h-[15px] border rounded-[3px] flex-shrink-0 flex items-center justify-center text-[9px]
        ${isSelected ? 'bg-[#4e96f1] border-[#4e96f1] text-white' : 'border-[#2d3b4f]'}
      `}>
        {isSelected && '✓'}
      </div>

      {/* Col 2 — Merchant + Account */}
      <div className="flex items-baseline gap-2 min-w-0 pl-3">
        <span className="text-[13px] font-semibold text-text-main truncate leading-snug">
          {tx.merchant}
        </span>
        {tx.account && (
          <span className="text-[11px] text-[#4e617d] truncate flex-shrink-0 leading-snug">
            {tx.account}
          </span>
        )}
      </div>

      {/* Col 3 — Category tag (clickable, opens picker) */}
      <div className="relative flex items-center">
        {tx.category ? (
          <button
            onClick={handleCategoryClick}
            className={`category-tag flex items-center gap-1 ${tx.categoryClass} hover:opacity-75 transition-opacity`}
          >
            {tx.categoryEmoji} {tx.category}
          </button>
        ) : (
          <button
            onClick={handleCategoryClick}
            className="text-[11px] text-[#2d3b4f] hover:text-[#4e617d] transition-colors flex items-center gap-0.5"
          >
            <span className="material-symbols-outlined text-[12px]">add</span>
            <span>Category</span>
          </button>
        )}

        {pickerOpen && (
          <CategoryPicker
            onSelect={handleSelect}
            onClear={handleClear}
            onClose={() => setPickerOpen(false)}
          />
        )}
      </div>

      {/* Col 4 — Amount */}
      <div className={`text-[13px] font-bold text-right tabular-nums
        ${tx.income ? 'text-[#22c55e]' : 'text-text-main'}`}>
        {tx.income ? '+' : ''}{tx.amount}
      </div>
    </div>
  );
}


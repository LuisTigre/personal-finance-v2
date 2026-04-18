import { useState, useRef, useEffect } from 'react';
import type { Transaction } from '../data/transactions';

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

export { CATEGORIES };

interface RowProps {
  tx: Transaction;
  isActive: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onCategoryChange?: (id: string, category: string, categoryEmoji: string, categoryClass: string) => void;
  compact?: boolean;
}

export default function TransactionRow({ tx, isActive, isSelected, onSelect, onToggleSelect, onCategoryChange, compact = false }: RowProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div
      onClick={() => onSelect(tx.id)}
      className={`table-row-condensed group ${isActive ? 'bg-[#5b96f1]/10' : ''} ${isSelected ? 'is-selected-indicator' : ''}`}
    >
      {/* ── Checkbox Area ── */}
      <div 
        onClick={(e) => { e.stopPropagation(); onToggleSelect(tx.id); }}
        className={`
          w-4 h-4 rounded flex-shrink-0 flex items-center justify-center transition-all mr-4
          ${isSelected 
            ? 'bg-[#5b96f1] border-[#5b96f1] text-white' 
            : 'border border-[#1e293b] text-transparent group-hover:border-[#5b96f1]/50'
          }
        `}
      >
        <span className="material-symbols-outlined text-[12px] font-bold">check</span>
      </div>

      {/* ── Merchant & Account Info ── */}
      <div className="flex-1 min-w-0 flex items-center gap-2 group/text">
        <p className="table-text-primary max-w-[70%] shrink-0">
          {tx.merchant}
        </p>
        <div className="flex items-center gap-2 overflow-hidden">
           {tx.account && (
             <>
               <div className="w-[1px] h-2.5 bg-white/10 shrink-0" />
               <span className="table-text-secondary truncate">{tx.account}</span>
             </>
           )}
        </div>
      </div>

      {/* ── Category Area ── */}
      <div className="relative w-48 shrink-0 px-4 flex justify-end">
        {tx.category ? (
          <button
            onClick={(e) => { e.stopPropagation(); setPickerOpen(!pickerOpen); }}
            className={`table-tag-condensed ${tx.categoryClass} shadow-sm max-w-full`}
          >
            <span className="text-[12px] shrink-0">{tx.categoryEmoji}</span>
            <span className="truncate leading-none uppercase tracking-wider">{tx.category}</span>
          </button>
        ) : (
          <button
            onClick={(e) => { e.stopPropagation(); setPickerOpen(!pickerOpen); }}
            className="flex items-center gap-1.5 px-3 py-0.5 rounded-full border border-dashed border-white/10 text-[9px] font-extrabold text-[#486e9e] hover:border-[#5b96f1] hover:text-[#5b96f1] transition-all"
          >
            <span className="material-symbols-outlined text-[13px]">add</span>
            CAT
          </button>
        )}

        {pickerOpen && (
          <CategoryPicker
            onSelect={(label, emoji, cls) => { onCategoryChange?.(tx.id, label, emoji, cls); setPickerOpen(false); }}
            onClose={() => setPickerOpen(false)}
          />
        )}
      </div>

      {/* ── Amount Area ── */}
      <div className={`table-text-amount ${tx.income ? 'text-[#22c55e]' : 'text-white'} transition-transform duration-300`}>
        {tx.income ? '+' : ''}{tx.amount}
      </div>
    </div>
  );
}

export function CategoryPicker({ onSelect, onClose }: { onSelect: (l: string, e: string, c: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handle(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); }
    setTimeout(() => document.addEventListener('mousedown', handle), 10);
    return () => document.removeEventListener('mousedown', handle);
  }, [onClose]);

  return (
    <div ref={ref} className="absolute top-full right-0 mt-1 z-[60] w-72 bg-[#0d1b32] border border-white/10 rounded-xl shadow-2xl p-2.5 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
       <div className="grid grid-cols-2 gap-1.5 max-h-64 overflow-y-auto no-scrollbar py-0.5">
          {CATEGORIES.map(c => (
            <button 
              key={c.label} 
              onClick={() => onSelect(c.label, c.emoji, c.cls)} 
              className={`flex items-center gap-1.5 px-2.5 h-7 rounded-lg app-text-label hover:bg-white/5 transition-all text-left ${c.cls}/10 group/item`}
            >
               <span className="text-[12px] shrink-0">{c.emoji}</span>
               <span className="truncate w-full leading-none">{c.label}</span>
            </button>
          ))}
       </div>
    </div>
  );
}

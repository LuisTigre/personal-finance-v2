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
  isSelected: boolean;
  onSelect: (id: string) => void;
  onCategoryChange?: (id: string, category: string, categoryEmoji: string, categoryClass: string) => void;
  compact?: boolean;
}

export default function TransactionRow({ tx, isSelected, onSelect, onCategoryChange, compact = false }: RowProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div
      onClick={() => onSelect(tx.id)}
      className={`
        group flex items-center ${compact ? 'px-3 py-3' : 'px-6 py-4'} rounded-2xl mb-1 cursor-pointer transition-all duration-300 relative border-l-4
        ${isSelected 
          ? 'bg-[#162442] border-[#5b96f1] shadow-[0_4px_12px_rgba(0,0,0,0.3)] translate-x-1' 
          : 'hover:bg-white/[0.025] hover:translate-x-0.5 border-transparent'
        }
      `}
    >
      {/* ── Checkbox Area ── */}
      <div className={`
        w-5 h-5 rounded-md flex-shrink-0 flex items-center justify-center transition-all ${compact ? 'mr-3' : 'mr-4'}
        ${isSelected 
          ? 'bg-[#5b96f1] border-[#5b96f1] text-white' 
          : 'border border-[#1e293b] text-transparent group-hover:border-[#5b96f1]/50'
        }
      `}>
        <span className="material-symbols-outlined text-[14px] font-bold">check</span>
      </div>

      {/* ── Merchant Info ── */}
      <div className="flex-1 min-w-0 mr-4 flex items-center gap-3">
        <p className={`${compact ? 'text-[14px]' : 'text-[15px]'} font-bold truncate transition-colors ${isSelected ? 'text-white' : 'text-white/90 group-hover:text-white'}`}>
          {tx.merchant}
        </p>
        {tx.account && (
          <>
            <div className="w-[1px] h-3 bg-white/10" />
            <span className="text-[13px] font-bold text-[#486e9e] truncate">{tx.account}</span>
          </>
        )}
      </div>

      {/* ── Category Area ── */}
      <div className={`relative ${compact ? 'w-32' : 'w-44'} shrink-0 px-4 flex justify-end`}>
        {tx.category ? (
          <button
            onClick={(e) => { e.stopPropagation(); setPickerOpen(!pickerOpen); }}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-[0.5px] transition-all hover:scale-105 ${tx.categoryClass} border border-white/5 shadow-sm truncate max-w-full`}
          >
            <span className="text-[12px]">{tx.categoryEmoji}</span>
            <span className="truncate">{tx.category}</span>
          </button>
        ) : (
          <button
            onClick={(e) => { e.stopPropagation(); setPickerOpen(!pickerOpen); }}
            className="flex items-center gap-1.5 text-[11px] font-bold text-[#2d3b4f] hover:text-[#486e9e] transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">add_circle</span>
            Add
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
      <div className={`${compact ? 'text-[15px]' : 'text-[16px]'} font-extrabold text-right tabular-nums w-24 shrink-0 transition-all ${tx.income ? 'text-[#22c55e]' : 'text-white'} ${isSelected ? 'scale-105' : ''}`}>
        {tx.income ? '+' : ''}{tx.amount}
      </div>
    </div>
  );
}

function CategoryPicker({ onSelect, onClose }: { onSelect: (l: string, e: string, c: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handle(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); }
    setTimeout(() => document.addEventListener('mousedown', handle), 10);
    return () => document.removeEventListener('mousedown', handle);
  }, [onClose]);

  return (
    <div ref={ref} className="absolute top-full left-0 mt-2 z-[60] w-64 bg-[#0d1b32] border border-white/10 rounded-2xl shadow-3xl p-4 overflow-hidden animate-in fade-in slide-in-from-top-4 duration-200">
       <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto no-scrollbar py-1">
          {CATEGORIES.map(c => (
            <button key={c.label} onClick={() => onSelect(c.label, c.emoji, c.cls)} className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-extrabold uppercase hover:bg-white/5 transition-all text-left ${c.cls}/10`}>
               <span className="text-[14px]">{c.emoji}</span>
               <span className="truncate">{c.label}</span>
            </button>
          ))}
       </div>
    </div>
  );
}

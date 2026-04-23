import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

export interface CategoryOption {
  id: string;
  label: string;
  emoji: string;
  cls: string;
  parentLabel?: string;
}

// ─── Search-first options (parents + subcategories) ──────────────────────────
export const CATEGORY_OPTIONS: CategoryOption[] = [
  { id: 'food', label: 'Food', emoji: '🍔', cls: 'bg-cat-food/15 text-cat-food' },
  { id: 'food-restaurants', label: 'Restaurants', parentLabel: 'Food', emoji: '🍽️', cls: 'bg-cat-food/15 text-cat-food' },
  { id: 'food-groceries', label: 'Groceries', parentLabel: 'Food', emoji: '🛒', cls: 'bg-cat-food/15 text-cat-food' },
  { id: 'food-takeaway', label: 'Take Away', parentLabel: 'Food', emoji: '🥡', cls: 'bg-cat-food/15 text-cat-food' },
  { id: 'coffee', label: 'Coffee', emoji: '☕', cls: 'bg-cat-coffee/15 text-cat-coffee' },
  { id: 'health', label: 'Health', emoji: '💪', cls: 'bg-cat-health/15 text-cat-health' },
  { id: 'subscriptions', label: 'Subscriptions', emoji: '💳', cls: 'bg-cat-subs/15 text-cat-subs' },
  { id: 'shopping', label: 'Shopping', emoji: '🛍️', cls: 'bg-cat-shops/15 text-cat-shops' },
  { id: 'car', label: 'Car', emoji: '🚗', cls: 'bg-cat-car/15 text-cat-car' },
  { id: 'gas-tolls', label: 'Gas & Tolls', emoji: '⛽', cls: 'bg-cat-gas/15 text-cat-gas' },
  { id: 'travel', label: 'Travel & Vacation', emoji: '✈️', cls: 'bg-cat-travel/15 text-cat-travel' },
  { id: 'donations', label: 'Donations', emoji: '🤝', cls: 'bg-cat-donations/15 text-cat-donations' },
  { id: 'entertainment', label: 'Entertainment', emoji: '🍿', cls: 'bg-cat-subs/15 text-cat-subs' },
  { id: 'insurance', label: 'Insurance', emoji: '☂️', cls: 'bg-cat-health/15 text-cat-health' },
  { id: 'dates', label: 'Dates', emoji: '📅', cls: 'bg-cat-travel/15 text-cat-travel' },
];

export const CATEGORIES = CATEGORY_OPTIONS;

export function getCategoryDisplayLabel(option: CategoryOption): string {
  return option.parentLabel ? `${option.parentLabel} > ${option.label}` : option.label;
}

interface CategoryPickerProps {
  onSelect: (label: string, emoji: string, cls: string) => void;
  onClose: () => void;
  anchorRect?: DOMRect | null;
}

export function CategoryPicker({ onSelect, onClose, anchorRect }: CategoryPickerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) { 
      if (ref.current && !ref.current.contains(e.target as Node)) onClose(); 
    }
    // Close on scroll to prevent the picker from detaching from the moving row
    function handleScroll() { onClose(); }

    setTimeout(() => {
      document.addEventListener('mousedown', handle);
      window.addEventListener('scroll', handleScroll, true);
      inputRef.current?.focus();
    }, 10);
    
    return () => {
      document.removeEventListener('mousedown', handle);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [onClose]);

  if (!anchorRect) return null;

  const query = searchTerm.trim().toLowerCase();
  const filtered = CATEGORIES.filter((option) => {
    if (!query) return true;
    const full = getCategoryDisplayLabel(option).toLowerCase();
    return (
      option.label.toLowerCase().includes(query) ||
      (option.parentLabel?.toLowerCase().includes(query) ?? false) ||
      full.includes(query)
    );
  });

  // Determine if there's enough space below, otherwise show above
  const showAbove = anchorRect.bottom + 400 > window.innerHeight;
  const top = showAbove 
    ? anchorRect.top - 8 
    : anchorRect.bottom + 8;

  return createPortal(
    <div 
      ref={ref} 
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        top: top,
        left: anchorRect.right - 256,
        width: 256,
        transform: showAbove ? 'translateY(-100%)' : 'none',
        zIndex: 9999
      }}
      className="bg-[#0a1425] border border-white/10 rounded-xl shadow-[0_12px_48px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col animate-in fade-in slide-in-from-top-2 duration-200"
    >
      {/* ── Search Header ── */}
      <div className="flex items-center gap-2 px-3.5 h-11 border-b border-white/5">
        <span className="material-symbols-outlined text-[18px] text-[#486e9e]">search</span>
        <input
          ref={inputRef}
          type="text"
          placeholder="Search..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="bg-transparent border-none outline-none text-[13px] text-white w-full placeholder:text-[#486e9e]"
        />
      </div>

      {/* ── Category List ── */}
      <div className="flex flex-col gap-0.5 max-h-72 overflow-y-auto no-scrollbar p-1.5">
        {filtered.map(c => (
          <button 
            key={c.id} 
            onClick={() => onSelect(getCategoryDisplayLabel(c), c.emoji, c.cls)} 
            className="flex items-center gap-3 px-2.5 h-9 rounded-lg hover:bg-white/5 transition-all text-left group/item"
          >
             <span className="text-[16px] shrink-0 transition-all">{c.emoji}</span>
             <div className="flex items-center gap-1.5 min-w-0">
               {c.parentLabel && (
                 <span className="text-[11px] text-white/35 uppercase tracking-wider truncate">{c.parentLabel}</span>
               )}
               {c.parentLabel && <span className="text-[11px] text-white/20">&gt;</span>}
               <span className="text-[13px] font-medium text-white/70 group-hover/item:text-white truncate">{c.label}</span>
             </div>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="px-3 py-4 text-center text-[12px] text-[#486e9e]">
            No categories found
          </div>
        )}
      </div>

      {/* ── Footer Actions ── */}
      <div className="p-1 border-t border-white/5 bg-white/[0.01]">
        <button className="flex items-center gap-3 px-3 h-9 w-full rounded-lg hover:bg-white/5 transition-all group/footer text-left">
          <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-hover/footer:text-[#5b96f1] transition-colors">add</span>
          <span className="text-[12px] font-semibold text-white/40 group-hover/footer:text-white transition-colors">New category</span>
        </button>
        <button className="flex items-center gap-3 px-3 h-9 w-full rounded-lg hover:bg-white/5 transition-all group/footer text-left">
          <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-hover/footer:text-[#ef4444] transition-colors">do_not_disturb_on</span>
          <span className="text-[12px] font-semibold text-white/40 group-hover/footer:text-white transition-colors">Exclude</span>
        </button>
      </div>
    </div>,
    document.body
  );
}

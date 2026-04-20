import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

// ─── All available categories ─────────────────────────────────────────────────
export const CATEGORIES = [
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

  const filtered = CATEGORIES.filter(c => 
    c.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const toProperCase = (str: string) => {
    return str.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  };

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
            key={c.label} 
            onClick={() => onSelect(c.label, c.emoji, c.cls)} 
            className="flex items-center gap-3 px-2.5 h-9 rounded-lg hover:bg-white/5 transition-all text-left group/item"
          >
             <span className="text-[16px] shrink-0 transition-all">{c.emoji}</span>
             <span className="text-[13px] font-medium text-white/70 group-hover/item:text-white truncate">
                {toProperCase(c.label)}
             </span>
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

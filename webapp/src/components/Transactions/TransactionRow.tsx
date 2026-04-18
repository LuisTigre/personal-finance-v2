import { useState, useRef, useEffect } from 'react';
import type { Transaction } from '../data/transactions';
import { CATEGORIES, CategoryPicker } from './CategoryPicker';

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
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const tagRef = useRef<HTMLButtonElement>(null);

  const handleOpenPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (tagRef.current) {
      setAnchorRect(tagRef.current.getBoundingClientRect());
    }
    setPickerOpen(true);
  };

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
            ref={tagRef}
            onClick={handleOpenPicker}
            className={`table-tag-condensed ${tx.categoryClass} shadow-sm max-w-full`}
          >
            <span className="text-[12px] shrink-0">{tx.categoryEmoji}</span>
            <span className="truncate leading-none uppercase tracking-wider">{tx.category}</span>
          </button>
        ) : (
          <button
            ref={tagRef}
            onClick={handleOpenPicker}
            className="flex items-center gap-1.5 px-3 py-0.5 rounded-full border border-dashed border-white/10 text-[9px] font-extrabold text-[#486e9e] hover:border-[#5b96f1] hover:text-[#5b96f1] transition-all"
          >
            <span className="material-symbols-outlined text-[13px]">add</span>
            CAT
          </button>
        )}

        {pickerOpen && (
          <CategoryPicker
            anchorRect={anchorRect}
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



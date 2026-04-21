import { useState, useRef } from 'react';
import type { Transaction } from '../../data/transactions';
import { CATEGORIES, CategoryPicker } from './CategoryPicker';
import { TagPicker } from './TagPicker';
import { useTags } from '../../contexts/TagsContext';

export { CATEGORIES };

interface RowProps {
  tx: Transaction;
  isActive?: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onToggleSelect?: (id: string) => void;
  onCategoryChange?: (id: string, category: string, categoryEmoji: string, categoryClass: string) => void;
  onTagsChange?: (id: string, tagIds: string[]) => void;
  compact?: boolean;
  variant?: 'default' | 'history';
}

export default function TransactionRow({ 
  tx, 
  isActive = false, 
  isSelected, 
  onSelect, 
  onToggleSelect = () => {}, 
  onCategoryChange, 
  onTagsChange, 
  compact = false,
  variant = 'default'
}: RowProps) {
  const { getTagById } = useTags();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [tagAnchorRect, setTagAnchorRect] = useState<DOMRect | null>(null);
  const catRef = useRef<HTMLButtonElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);

  const handleOpenCatPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (catRef.current) {
      setAnchorRect(catRef.current.getBoundingClientRect());
    }
    setPickerOpen(true);
  };

  const handleOpenTagPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (tagRef.current) {
      setTagAnchorRect(tagRef.current.getBoundingClientRect());
    }
    setTagPickerOpen(true);
  };

  return (
    <div
      onClick={() => onSelect(tx.id)}
      data-id={tx.id}
      className={`table-row-condensed group transaction-row ${isActive ? 'bg-[#5b96f1]/10' : ''} ${isSelected ? 'is-selected-indicator' : ''}`}
    >
      {/* --- Checkbox Area --- */}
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

      {/* --- Merchant & Account Info --- */}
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

      {/* --- Category Area --- */}
      <div className="relative w-48 shrink-0 px-4 flex justify-end items-center gap-2">
        {/* Tag Indicator (Dot + Count) */}
        <div className="relative group/tag" ref={tagRef}>
          {tx.tagIds && tx.tagIds.length > 0 ? (
            <button 
              onClick={handleOpenTagPicker}
              className="flex items-center gap-1.5 px-1.5 h-5 rounded-full bg-white/[0.04] border border-white/5 shadow-sm hover:bg-white/[0.1] transition-all"
            >
              <div 
                className={`w-1.5 h-1.5 rounded-full ${getTagById(tx.tagIds[0])?.hex ? '' : getTagById(tx.tagIds[0])?.dotColor || 'bg-white'}`} 
                style={getTagById(tx.tagIds[0])?.hex ? { backgroundColor: getTagById(tx.tagIds[0])?.hex } : {}}
              />
              <span className="text-[10px] font-extrabold text-[#486e9e] leading-none mb-0.5 group-hover/tag:text-white">{tx.tagIds.length}</span>
            </button>
          ) : (
            <button 
              onClick={handleOpenTagPicker}
              className="w-5 h-5 rounded-full flex items-center justify-center text-[#486e9e] opacity-0 group-hover:opacity-100 hover:bg-white/[0.05] hover:text-white transition-all"
            >
              <span className="material-symbols-outlined text-[14px]">sell</span>
            </button>
          )}

          {tagPickerOpen && (
            <TagPicker
              anchorRect={tagAnchorRect}
              selectedTagIds={tx.tagIds || []}
              onToggle={(tagId) => {
                const current = tx.tagIds || [];
                const next = current.includes(tagId) ? current.filter(id => id !== tagId) : [...current, tagId];
                onTagsChange?.(tx.id, next);
              }}
              onClose={() => setTagPickerOpen(false)}
            />
          )}
        </div>

        {tx.category ? (
          <button
            ref={catRef}
            onClick={handleOpenCatPicker}
            className={`table-tag-condensed ${tx.categoryClass} shadow-sm max-w-full`}
          >
            <span className="text-[12px] shrink-0">{tx.categoryEmoji}</span>
            <span className="truncate leading-none uppercase tracking-wider">{tx.category}</span>
          </button>
        ) : (
          <button
            ref={catRef}
            onClick={handleOpenCatPicker}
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

      {/* --- Amount Area --- */}
      <div className="flex items-center gap-2 ml-4">
        <div className={`table-text-amount ${tx.income ? 'text-[#22c55e]' : 'text-white'} transition-transform duration-300 tabular-nums`}>
          {tx.income ? '+' : ''}{tx.amount}
        </div>
        
        {/* Review Indicator (Blue Dot) */}
        {!tx.isReviewed && (
          <div 
            className="w-1.5 h-1.5 rounded-full bg-[#007aff] shadow-[0_0_8px_rgba(0,122,255,0.6)] animate-pulse" 
            title="Unreviewed"
          />
        )}
      </div>
    </div>
  );
}

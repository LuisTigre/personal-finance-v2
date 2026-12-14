import { useEffect, useRef, useState } from 'react';
import { normalizeCurrency } from '../../lib/currency';
import EmojiPicker from '../Shared/EmojiPicker';
import categoryService from '../../api/categoryService';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { CATEGORY_PALETTE, nextFreeColor, normalizeColor } from '../../lib/categoryColors';


interface CategoryFormProps {
  onSave: (data: any) => void;
  onCancel: () => void;
  defaultType?: 'EXPENSE' | 'INCOME';
  currencyCode?: string;
  hideButtons?: boolean;
  formId?: string;
}

export default function CategoryForm({ onSave, onCancel, defaultType = 'EXPENSE', currencyCode = 'PLN', hideButtons = false, formId }: CategoryFormProps) {
  const [label, setLabel] = useState('');
  const [emoji, setEmoji] = useState('🏆');
  const [budget, setBudget] = useState('');
  // Colours other categories already have (colour → category name). A new
  // category gets the first free one; taken ones cannot be picked.
  const { currentEnvironmentId } = useEnvironment();
  const [taken, setTaken] = useState<Map<string, string>>(new Map());
  // Until the user picks one, the colour is simply the first free one.
  const [chosenColor, setChosenColor] = useState<string | null>(null);
  const color = chosenColor ?? nextFreeColor(taken.keys());
  useEffect(() => {
    if (!currentEnvironmentId) return;
    let cancelled = false;
    categoryService.listCategories(currentEnvironmentId)
      .then((cats) => {
        if (cancelled) return;
        const owners = new Map<string, string>();
        cats.filter((c) => !c.parentCategoryId).forEach((c) => { if (c.color) owners.set(normalizeColor(c.color), c.name); });
        setTaken(owners);
      })
      .catch(() => { /* the palette still works without the list */ });
    return () => { cancelled = true; };
  }, [currentEnvironmentId]);
  const [isRecurring, setIsRecurring] = useState(false);
  const [categoryType, setCategoryType] = useState<'EXPENSE' | 'INCOME'>(defaultType);
  const customColorInputRef = useRef<HTMLInputElement>(null);
  const currencySymbol = new Intl.NumberFormat('en', {
    style: 'currency',
    currency: normalizeCurrency(currencyCode),
  }).formatToParts(0).find((part) => part.type === 'currency')?.value ?? normalizeCurrency(currencyCode);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      label,
      emoji,
      budget: parseFloat(budget) || 0,
      spent: 0,
      color,
      recurring: isRecurring,
      categoryType,
    });
  };

  return (
    <form id={formId} onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        {/* Name Input */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Category Name</label>
          <input 
            type="text"
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Subscriptions"
            className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-[#5b96f1] transition-all"
          />
          <div className="flex items-start gap-2 text-[11px] leading-4 text-[#bfdbfe] bg-[#0b2942]/35 border border-[#3b82f6]/35 rounded-md px-2.5 py-2">
            <span className="material-symbols-outlined text-[14px] leading-none mt-[1px] text-[#93c5fd]">tips_and_updates</span>
            <span>After creating the category, double-click it in the table to enter Edit mode and update its name or subcategories as needed.</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Type</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCategoryType('EXPENSE')}
              className={`h-10 rounded-xl border text-[11px] font-extrabold tracking-wide transition-all ${categoryType === 'EXPENSE' ? 'bg-[#5b96f1]/20 border-[#5b96f1]/50 text-white' : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/5'}`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => setCategoryType('INCOME')}
              className={`h-10 rounded-xl border text-[11px] font-extrabold tracking-wide transition-all ${categoryType === 'INCOME' ? 'bg-[#22c55e]/20 border-[#22c55e]/50 text-white' : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/5'}`}
            >
              Income
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">{categoryType === 'INCOME' ? 'Monthly Target' : 'Monthly Budget'}</label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 font-bold">{currencySymbol}</span>
            <input 
              type="number"
              step="0.01"
              required
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="0.00"
              className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-8 pr-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-[#5b96f1] transition-all tabular-nums"
            />
          </div>
        </div>

        {/* Emoji Selector */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Icon</label>
          <EmojiPicker value={emoji} onSelect={setEmoji} className="w-full max-w-[320px]" />
        </div>

        {/* Color Selector */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Color</label>
          <div className="flex flex-wrap gap-2 pt-1">
            {CATEGORY_PALETTE.map((c) => {
              const owner = taken.get(c);
              return (
                <button
                  key={c}
                  type="button"
                  disabled={Boolean(owner)}
                  onClick={() => setChosenColor(c)}
                  title={owner ? `Used by ${owner}` : c}
                  aria-label={owner ? `Colour used by ${owner}` : `Colour ${c}`}
                  className={`relative w-6 h-6 rounded-full border-2 transition-all ${color === c ? 'border-white scale-110' : 'border-transparent'} ${owner ? 'opacity-25 cursor-not-allowed' : ''}`}
                  style={{ backgroundColor: c }}
                >
                  {owner && <span className="absolute inset-0 flex items-center justify-center text-[12px] leading-none text-white/90">×</span>}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => customColorInputRef.current?.click()}
              className="w-5 h-5 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all group/custom"
              title="Custom color"
            >
              <span className="material-symbols-outlined text-[10px] text-white/40 group-hover/custom:text-white">palette</span>
            </button>
            <input
              ref={customColorInputRef}
              type="color"
              value={color}
              onChange={(e) => setChosenColor(e.target.value)}
              className="sr-only"
              aria-label="Pick custom category color"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isRecurring}
            onChange={(e) => setIsRecurring(e.target.checked)}
            className="accent-[#5b96f1]"
          />
          <span className="text-[11px] font-bold text-white/80">Recurring automatic deduction</span>
        </label>
      </div>

      <div className="pt-4 flex gap-3">
        {!hideButtons && (
          <>
            <button 
              type="button"
              onClick={onCancel}
              className="flex-1 py-4 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-extrabold tracking-tight transition-all"
            >
              Cancel
            </button>
            <button 
              type="submit"
              className="flex-2 py-4 px-8 rounded-2xl bg-[#5b96f1] hover:bg-[#6da2f3] text-white font-extrabold tracking-tight shadow-[0_10px_20px_rgba(91,150,241,0.2)] transition-all"
            >
              Create Category
            </button>
          </>
        )}
      </div>
    </form>
  );
}

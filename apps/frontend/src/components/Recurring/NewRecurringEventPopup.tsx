import { useState, useRef, useEffect } from 'react';
import type { Frequency } from '../../contexts/RulesContext';
import type { RecurringEvent } from '../../contexts/RecurringEventsContext';

type NewEventDraft = Omit<RecurringEvent, 'id' | 'occurrences' | 'source' | 'isActive'>;

interface NewRecurringEventPopupProps {
  anchorRect?: DOMRect | null;
  onSave: (event: Omit<RecurringEvent, 'id' | 'occurrences'>) => void;
  onClose: () => void;
}

const QUICK_ICONS = ['🏠', '🚗', '💡', '📱', '🏥', '🍽️', '🎬', '💳', '✈️', '🎓', '🏋️', '💰'];

const CATEGORY_PRESETS = [
  { label: 'Housing',       emoji: '🏠', cls: 'bg-blue-500/10 text-blue-400' },
  { label: 'Transport',     emoji: '🚗', cls: 'bg-yellow-500/10 text-yellow-400' },
  { label: 'Utilities',     emoji: '💡', cls: 'bg-orange-500/10 text-orange-400' },
  { label: 'Subscriptions', emoji: '💳', cls: 'bg-pink-500/10 text-pink-400' },
  { label: 'Health',        emoji: '🏥', cls: 'bg-green-500/10 text-green-400' },
  { label: 'Food',          emoji: '🍽️', cls: 'bg-red-500/10 text-red-400' },
  { label: 'Entertainment', emoji: '🎬', cls: 'bg-purple-500/10 text-purple-400' },
  { label: 'Education',     emoji: '🎓', cls: 'bg-cyan-500/10 text-cyan-400' },
  { label: 'Savings',       emoji: '💰', cls: 'bg-emerald-500/10 text-emerald-400' },
  { label: 'Other',         emoji: '📋', cls: 'bg-slate-500/10 text-slate-400' },
];

const FREQ_OPTIONS: { value: Frequency; label: string }[] = [
  { value: 'weekly',    label: 'Weekly' },
  { value: 'bi-weekly', label: 'Bi-Weekly' },
  { value: 'monthly',   label: 'Monthly' },
  { value: 'annually',  label: 'Annually' },
];

const today = () => new Date().toISOString().split('T')[0];

export default function NewRecurringEventPopup({ anchorRect, onSave, onClose }: NewRecurringEventPopupProps) {
  const popupRef = useRef<HTMLDivElement>(null);

  const [draft, setDraft] = useState<NewEventDraft>({
    name: '',
    icon: '📋',
    category: 'Other',
    categoryEmoji: '📋',
    categoryClass: 'bg-slate-500/10 text-slate-400',
    amount: 0,
    frequency: 'monthly',
    nextDate: today(),
    notes: '',
  });

  const [showIconPicker, setShowIconPicker] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [amountStr, setAmountStr] = useState('');

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  const set = <K extends keyof NewEventDraft>(key: K, val: NewEventDraft[K]) =>
    setDraft(d => ({ ...d, [key]: val }));

  const handleCategorySelect = (preset: typeof CATEGORY_PRESETS[0]) => {
    setDraft(d => ({
      ...d,
      category: preset.label,
      categoryEmoji: preset.emoji,
      categoryClass: preset.cls,
    }));
    setShowCategoryPicker(false);
  };

  const handleSave = () => {
    if (!draft.name.trim()) return;
    onSave({
      ...draft,
      amount: parseFloat(amountStr) || 0,
      source: 'manual',
      isActive: true,
    });
    onClose();
  };

  // Popup position
  const top = (anchorRect?.bottom ?? 80) + 8;
  const left = Math.max(12, Math.min(anchorRect?.left ?? (window.innerWidth - 420), window.innerWidth - 432));

  return (
    <div
      ref={popupRef}
      style={{ top, left }}
      className="fixed z-[230] w-[420px] rounded-2xl border border-white/10 bg-[#091226]/97 backdrop-blur-xl shadow-[0_24px_48px_rgba(0,0,0,0.5)] animate-in fade-in zoom-in-95 slide-in-from-top-1"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-[#5b96f1]">autorenew</span>
          <span className="text-[13px] font-extrabold tracking-wide text-white uppercase">New Recurring Event</span>
        </div>
        <button onClick={onClose} className="text-[#4e617d] hover:text-white transition-colors">
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>

      <div className="p-5 space-y-4">

        {/* Icon + Name Row */}
        <div className="flex gap-3">
          {/* Icon Button */}
          <div className="relative">
            <button
              onClick={() => { setShowIconPicker(p => !p); setShowCategoryPicker(false); }}
              className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-[20px] hover:bg-white/[0.08] transition-all shrink-0"
            >
              {draft.icon}
            </button>
            {showIconPicker && (
              <div className="absolute top-12 left-0 z-10 bg-[#0d1b30] border border-white/10 rounded-xl p-2 grid grid-cols-6 gap-1 shadow-xl">
                {QUICK_ICONS.map(ic => (
                  <button
                    key={ic}
                    onClick={() => { set('icon', ic); setShowIconPicker(false); }}
                    className="w-8 h-8 flex items-center justify-center text-[18px] rounded-lg hover:bg-white/10 transition-all"
                  >
                    {ic}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Name */}
          <input
            type="text"
            value={draft.name}
            onChange={e => set('name', e.target.value)}
            placeholder="Event name (e.g. Netflix, Rent…)"
            className="flex-1 bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-[13px] font-semibold text-white placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors"
          />
        </div>

        {/* Amount + Frequency Row */}
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-[#4e617d] font-bold">$</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={amountStr}
              onChange={e => setAmountStr(e.target.value)}
              placeholder="0.00"
              className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-7 pr-3 py-2 text-[13px] font-semibold text-white placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors"
            />
          </div>

          <select
            value={draft.frequency}
            onChange={e => set('frequency', e.target.value as Frequency)}
            className="bg-[#0d1b30] border border-white/10 rounded-xl px-3 py-2 text-[13px] font-semibold text-white focus:outline-none focus:border-[#5b96f1]/50 transition-colors cursor-pointer"
          >
            {FREQ_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {/* Category + Next Date Row */}
        <div className="flex gap-3">
          {/* Category picker */}
          <div className="relative flex-1">
            <button
              onClick={() => { setShowCategoryPicker(p => !p); setShowIconPicker(false); }}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.06] transition-all`}
            >
              <span className="text-[14px]">{draft.categoryEmoji}</span>
              <span className="text-[13px] font-semibold text-white flex-1 text-left">{draft.category}</span>
              <span className="material-symbols-outlined text-[14px] text-[#4e617d]">expand_more</span>
            </button>
            {showCategoryPicker && (
              <div className="absolute top-11 left-0 z-10 w-full bg-[#0d1b30] border border-white/10 rounded-xl py-1 shadow-xl">
                {CATEGORY_PRESETS.map(p => (
                  <button
                    key={p.label}
                    onClick={() => handleCategorySelect(p)}
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/[0.05] transition-all"
                  >
                    <span className="text-[14px]">{p.emoji}</span>
                    <span className="text-[13px] font-semibold text-white">{p.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Next date */}
          <input
            type="date"
            value={draft.nextDate}
            onChange={e => set('nextDate', e.target.value)}
            className="bg-[#0d1b30] border border-white/10 rounded-xl px-3 py-2 text-[13px] font-semibold text-white focus:outline-none focus:border-[#5b96f1]/50 transition-colors cursor-pointer"
          />
        </div>

        {/* Notes (optional) */}
        <input
          type="text"
          value={draft.notes ?? ''}
          onChange={e => set('notes', e.target.value)}
          placeholder="Notes (optional)"
          className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-[13px] text-[#8a94a6] placeholder:text-[#4e617d] focus:outline-none focus:border-[#5b96f1]/50 transition-colors"
        />

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-1">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-[12px] font-bold text-[#4e617d] hover:text-white hover:bg-white/[0.04] transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!draft.name.trim()}
            className="px-5 py-2 rounded-xl text-[12px] font-extrabold bg-[#5b96f1] text-white hover:bg-[#4a7ee0] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            Add Event
          </button>
        </div>
      </div>
    </div>
  );
}

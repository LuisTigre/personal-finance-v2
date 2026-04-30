import { useState, useRef, useEffect } from 'react';
import type { Frequency, AutoReviewType } from '../../contexts/RulesContext';
import { CategoryPicker } from '../Transactions/CategoryPicker';
import type { RecurringEvent } from '../../contexts/RecurringEventsContext';

type AmountMode = 'range' | 'exact' | 'any';
type NewEventDraft = Omit<RecurringEvent, 'id' | 'occurrences' | 'source' | 'isActive'>;

interface NewRecurringEventPopupProps {
  anchorRect?: DOMRect | null;
  currencyCode: string;
  initialEvent?: RecurringEvent; // when provided, popup is in edit mode
  onSave: (event: Omit<RecurringEvent, 'id' | 'occurrences'>) => void;
  onClose: () => void;
}

const QUICK_ICONS = ['🏠', '🚗', '💡', '📱', '🏥', '🍽️', '🎬', '💳', '✈️', '🎓', '🏋️', '💰'];

const FREQ_OPTIONS: { value: Frequency; label: string }[] = [
  { value: 'weekly',    label: 'Weekly' },
  { value: 'bi-weekly', label: 'Bi-Weekly' },
  { value: 'monthly',   label: 'Monthly' },
  { value: 'annually',  label: 'Annually' },
  { value: 'custom',    label: 'Custom' },
];

const today = () => new Date().toISOString().split('T')[0];

export default function NewRecurringEventPopup({ anchorRect, currencyCode, initialEvent, onSave, onClose }: NewRecurringEventPopupProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  const isEditMode = !!initialEvent;

  const [draft, setDraft] = useState<NewEventDraft>(
    initialEvent
      ? {
          name: initialEvent.name,
          icon: initialEvent.icon,
          category: initialEvent.category,
          categoryEmoji: initialEvent.categoryEmoji,
          categoryClass: initialEvent.categoryClass,
          categoryId: initialEvent.categoryId,
          amount: initialEvent.amount,
          frequency: initialEvent.frequency,
          nextDate: initialEvent.nextDate,
          notes: initialEvent.notes ?? '',
          ruleId: initialEvent.ruleId,
        }
      : {
          name: '',
          icon: '📋',
          category: 'Other',
          categoryEmoji: '📋',
          categoryClass: 'bg-slate-500/10 text-slate-400',
          amount: 0,
          frequency: 'monthly',
          nextDate: today(),
          notes: '',
        }
  );

  const [showIconPicker, setShowIconPicker] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [categoryBtnRect, setCategoryBtnRect] = useState<DOMRect | null>(null);
  const categoryBtnRef = useRef<HTMLButtonElement>(null);
  const [amountStr, setAmountStr] = useState(initialEvent ? String(initialEvent.amount) : '');
  const [amountMode, setAmountMode] = useState<AmountMode>(initialEvent?.amountMode ?? 'exact');
  const [autoReviewType, setAutoReviewType] = useState<AutoReviewType>(initialEvent?.autoReviewType ?? 'never');
  const currencySymbol = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currencyCode,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).formatToParts(0).find((part) => part.type === 'currency')?.value ?? currencyCode;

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

  const handleCategorySelect = (label: string, emoji: string, cls: string, categoryId?: string) => {
    setDraft(d => ({ ...d, category: label, categoryEmoji: emoji, categoryClass: cls, categoryId }));
    setShowCategoryPicker(false);
  };

  const handleSave = () => {
    if (!draft.name.trim()) return;
    const baseAmt = parseFloat(amountStr) || 0;
    onSave({
      ...draft,
      amount: baseAmt,
      amountMode,
      autoReviewType,
      source: initialEvent?.source ?? 'manual',
      isActive: initialEvent?.isActive ?? true,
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
          <span className="text-[13px] font-extrabold tracking-wide text-white uppercase">{isEditMode ? 'Edit Recurring Event' : 'New Recurring Event'}</span>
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
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-[#4e617d] font-bold">{currencySymbol}</span>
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
              ref={categoryBtnRef}
              onClick={() => {
                setShowIconPicker(false);
                const rect = categoryBtnRef.current?.getBoundingClientRect() ?? null;
                setCategoryBtnRect(rect);
                setShowCategoryPicker(p => !p);
              }}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.06] transition-all`}
            >
              <span className="text-[14px]">{draft.categoryEmoji}</span>
              <span className="text-[13px] font-semibold text-white flex-1 text-left">{draft.category}</span>
              <span className="material-symbols-outlined text-[14px] text-[#4e617d]">expand_more</span>
            </button>
            {showCategoryPicker && (
              <CategoryPicker
                anchorRect={categoryBtnRect}
                onSelect={handleCategorySelect}
                onClose={() => setShowCategoryPicker(false)}
              />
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

        {/* Amount Criteria */}
        <div className="space-y-2">
          <label className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[1px]">Amount Criteria</label>
          <div className="grid grid-cols-3 gap-1.5">
            {([
              { id: 'range', label: `Around ${currencySymbol}` },
              { id: 'exact', label: `Exact ${currencySymbol}` },
              { id: 'any',   label: `Any ${currencySymbol}` },
            ] as { id: AmountMode; label: string }[]).map(m => (
              <button
                key={m.id}
                onClick={() => setAmountMode(m.id)}
                className={`p-2 rounded-xl text-[9px] font-extrabold uppercase tracking-[0.5px] transition-all border ${amountMode === m.id ? 'bg-white/10 text-white border-white/20' : 'bg-white/[0.02] text-[#4e617d] border-white/5 hover:bg-white/[0.05]'}`}
              >
                {m.label}
              </button>
            ))}
          </div>
          {amountMode === 'range' && (() => {
            const base = parseFloat(amountStr) || 0;
            return (
              <div className="px-2 py-1.5 bg-white/[0.02] rounded-lg border border-white/5">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-[#5b96f1] tabular-nums">
                  <span className="text-[#4e617d] font-bold">from</span>
                  <span>{currencySymbol}{(base * 0.9).toFixed(2)}</span>
                  <span className="text-[#4e617d] font-bold">to</span>
                  <span>{currencySymbol}{(base * 1.1).toFixed(2)}</span>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Auto-Review Strategy */}
        <div className="space-y-2">
          <label className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[1px]">Auto-Review Strategy</label>
          <div className="space-y-1.5">
            {([
              { id: 'never',  label: 'Never (Always show blue dot)', desc: 'Best for awareness & health goals' },
              { id: 'exact',  label: 'On Exact Match Only',          desc: 'Best for fixed bills like Rent/Netflix' },
              { id: 'always', label: 'Always (Full automation)',      desc: 'Hide from review feed entirely' },
            ] as { id: AutoReviewType; label: string; desc: string }[]).map(r => (
              <button
                key={r.id}
                onClick={() => setAutoReviewType(r.id)}
                className={`w-full text-left p-2.5 rounded-xl transition-all border ${autoReviewType === r.id ? 'bg-[#5b96f1]/10 text-white border-[#5b96f1]/30' : 'bg-white/[0.02] text-[#4e617d] border-white/5 hover:bg-white/[0.04]'}`}
              >
                <div className="text-[10px] font-extrabold uppercase tracking-[0.5px] mb-0.5">{r.label}</div>
                <div className="text-[8px] font-bold text-[#486e9e] leading-tight">{r.desc}</div>
              </button>
            ))}
          </div>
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
            {isEditMode ? 'Save Changes' : 'Add Event'}
          </button>
        </div>
      </div>
    </div>
  );
}

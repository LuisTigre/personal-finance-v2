import { useState, useRef, useEffect } from 'react';
import type { Frequency, AutoReviewType } from '../../contexts/RulesContext';
import { CategoryPicker } from '../Transactions/CategoryPicker';
import type { RecurringEvent } from '../../contexts/RecurringEventsContext';
import { getCurrencySymbol } from '../../lib/currency';
import { useMediaQuery } from '../../hooks/useMediaQuery';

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
  const isMobile = useMediaQuery('(max-width: 639px)');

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
  const currencySymbol = getCurrencySymbol(currencyCode);

  // Close on outside click (only for desktop popup mode)
  useEffect(() => {
    if (isMobile) return;
    const handler = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose, isMobile]);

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

  // Popup position for desktop
  const top = (anchorRect?.bottom ?? 80) + 8;
  const left = Math.max(12, Math.min(anchorRect?.left ?? (window.innerWidth - 420), window.innerWidth - 432));

  return (
    <>
      {/* Backdrop for mobile */}
      {isMobile && (
        <div 
          className="fixed inset-0 z-[220] bg-dark-neutral-overlay animate-in fade-in"
          onClick={onClose}
        />
      )}

      <div
        ref={popupRef}
        style={!isMobile ? { top, left } : {}}
        className={`
          fixed z-[230] font-public-sans transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] flex flex-col
          ${isMobile 
            ? 'bottom-0 left-0 right-0 max-h-[90vh] rounded-t-[2.5rem] bg-dark-neutral-surface shadow-[0_-12px_60px_rgba(0,0,0,0.8)] animate-in slide-in-from-bottom-full pb-safe border-t border-dark-neutral-border' 
            : 'w-[440px] max-h-[85vh] rounded-[2rem] border border-dark-neutral-border bg-dark-neutral-surface shadow-[0_32px_80px_rgba(0,0,0,0.7)] animate-in fade-in zoom-in-95 slide-in-from-top-4'
          }
        `}
      >
        {/* Mobile Drag Handle */}
        {isMobile && (
          <div className="flex justify-center pt-5 pb-2">
            <div className="w-10 h-1.5 rounded-full bg-white/10" />
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between px-6 md:px-8 py-5 md:py-6 border-b border-white/[0.04] shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-[#5b96f1]/10 flex items-center justify-center text-[#5b96f1]">
              <span className="material-symbols-outlined text-[20px]">autorenew</span>
            </div>
            <span className="text-[14px] font-black uppercase tracking-[1.5px] text-white">{isEditMode ? 'Edit Recurring' : 'Configure Recurring'}</span>
          </div>
          <button 
            onClick={onClose} 
            className="w-10 h-10 flex items-center justify-center rounded-full bg-white/5 text-[#4e617d] hover:text-white transition-all active:scale-90"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="flex-1 min-h-0 p-6 md:p-8 space-y-6 overflow-y-auto no-scrollbar">

          {/* Icon + Name Section */}
          <div className="space-y-4">
            <label className="text-[10px] font-black uppercase tracking-[1.5px] text-[#4e617d] px-1">Identity</label>
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <button
                  onClick={() => { setShowIconPicker(p => !p); setShowCategoryPicker(false); }}
                  className="w-14 h-14 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-center text-[28px] hover:bg-white/[0.08] transition-all shadow-lg"
                >
                  {draft.icon}
                </button>
                {showIconPicker && (
                  <div className="absolute top-16 left-0 z-10 bg-[#0d1b30] border border-white/10 rounded-2xl p-3 grid grid-cols-6 gap-2 shadow-2xl animate-in fade-in zoom-in-95">
                    {QUICK_ICONS.map(ic => (
                      <button
                        key={ic}
                        onClick={() => { set('icon', ic); setShowIconPicker(false); }}
                        className="w-10 h-10 flex items-center justify-center text-[20px] rounded-xl hover:bg-white/10 transition-all active:scale-90"
                      >
                        {ic}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <input
                type="text"
                value={draft.name}
                onChange={e => set('name', e.target.value)}
                placeholder="Subscription or Bill name"
                className="flex-1 min-w-0 w-full h-14 bg-white/[0.02] border border-white/5 rounded-2xl px-5 py-3 text-[15px] font-bold text-white placeholder:text-[#2e3f54] focus:outline-none focus:border-[#5b96f1]/50 focus:bg-white/[0.04] transition-all"
              />
            </div>
          </div>

          {/* Amount + Frequency */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-4">
              <label className="text-[10px] font-black uppercase tracking-[1.5px] text-[#4e617d] px-1">Base Amount</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[14px] text-[#4e617d] font-black">{currencySymbol}</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amountStr}
                  onChange={e => setAmountStr(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-white/[0.02] border border-white/5 rounded-[20px] pl-9 pr-5 h-14 text-[15px] font-black text-white placeholder:text-[#2e3f54] focus:outline-none focus:border-[#5b96f1]/50 focus:bg-white/[0.04] transition-all tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-4">
              <label className="text-[10px] font-black uppercase tracking-[1.5px] text-[#4e617d] px-1">Billing Cycle</label>
              <select
                value={draft.frequency}
                onChange={e => set('frequency', e.target.value as Frequency)}
                className="w-full h-14 bg-[#0d1b30] border border-white/5 rounded-[20px] px-5 text-[14px] font-black text-white focus:outline-none focus:border-[#5b96f1]/50 transition-all cursor-pointer appearance-none bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%234e617d%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E')] bg-[length:12px_12px] bg-[right_1.2rem_center] bg-no-repeat"
              >
                {FREQ_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Category + Next Date */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-4">
              <label className="text-[10px] font-black uppercase tracking-[1.5px] text-[#4e617d] px-1">Classification</label>
              <div className="relative">
                <button
                  ref={categoryBtnRef}
                  onClick={() => {
                    setShowIconPicker(false);
                    const rect = categoryBtnRef.current?.getBoundingClientRect() ?? null;
                    setCategoryBtnRect(rect);
                    setShowCategoryPicker(p => !p);
                  }}
                  className="w-full flex items-center gap-3 px-5 h-14 rounded-[20px] border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-all"
                >
                  <span className="text-[18px]">{draft.categoryEmoji}</span>
                  <span className="text-[14px] font-black text-white flex-1 text-left truncate">{draft.category}</span>
                </button>
                {showCategoryPicker && (
                  <CategoryPicker
                    anchorRect={categoryBtnRect}
                    selectedCategoryLabel={draft.category}
                    onSelect={handleCategorySelect}
                    onClose={() => setShowCategoryPicker(false)}
                  />
                )}
              </div>
            </div>

            <div className="space-y-4">
              <label className="text-[10px] font-black uppercase tracking-[1.5px] text-[#4e617d] px-1">Next Payment</label>
              <input
                type="date"
                value={draft.nextDate}
                onChange={e => set('nextDate', e.target.value)}
                className="w-full h-14 bg-[#0d1b30] border border-white/5 rounded-[20px] px-5 text-[14px] font-black text-white focus:outline-none focus:border-[#5b96f1]/50 transition-all cursor-pointer"
              />
            </div>
          </div>

          {/* Amount Criteria */}
          <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <label className="text-[10px] font-black uppercase tracking-[1.5px] text-[#4e617d]">Amount Sensitivity</label>
              {amountMode === 'range' && (() => {
                const base = parseFloat(amountStr) || 0;
                return (
                  <div className="flex items-center gap-1.5 text-[10px] font-black text-[#5b96f1] tabular-nums bg-[#5b96f1]/10 px-2 py-0.5 rounded-full border border-[#5b96f1]/20">
                    <span>{currencySymbol}{(base * 0.9).toFixed(0)}</span>
                    <span className="text-[#4e617d] opacity-50">→</span>
                    <span>{currencySymbol}{(base * 1.1).toFixed(0)}</span>
                  </div>
                );
              })()}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'range', label: 'Flex Range', icon: 'sync_alt' },
                { id: 'exact', label: 'Fixed Sum',  icon: 'match_case' },
                { id: 'any',   label: 'Volatile',   icon: 'waves' },
              ] as { id: AmountMode; label: string; icon: string }[]).map(m => (
                <button
                  key={m.id}
                  onClick={() => setAmountMode(m.id)}
                  className={`flex flex-col items-center gap-2 p-3.5 rounded-[20px] transition-all border ${
                    amountMode === m.id 
                      ? 'bg-[#5b96f1]/20 text-[#5b96f1] border-[#5b96f1]/40 shadow-lg shadow-[#5b96f1]/10' 
                      : 'bg-white/[0.02] text-[#4e617d] border-white/5 hover:bg-white/[0.05]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">{m.icon}</span>
                  <span className="text-[9px] font-black uppercase tracking-[1px] text-center">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Auto-Review Strategy */}
          <div className="space-y-4">
            <label className="text-[10px] font-black uppercase tracking-[1.5px] text-[#4e617d] px-1">Automation Strategy</label>
            <div className="space-y-3">
              {([
                { id: 'never',  label: 'Manual Verification', desc: 'Notify me to review every occurrence' },
                { id: 'exact',  label: 'Smart Match',        desc: 'Auto-verify if amount matches exactly' },
                { id: 'always', label: 'Full Automation',   desc: 'Never ask, just update the status' },
              ] as { id: AutoReviewType; label: string; desc: string }[]).map(r => (
                <button
                  key={r.id}
                  onClick={() => setAutoReviewType(r.id)}
                  className={`w-full text-left p-5 rounded-[24px] transition-all border group flex items-start gap-4 ${
                    autoReviewType === r.id 
                      ? 'bg-white/[0.05] text-white border-white/20' 
                      : 'bg-white/[0.01] text-[#4e617d] border-white/5 hover:bg-white/[0.03]'
                  }`}
                >
                  <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                    autoReviewType === r.id ? 'border-[#5b96f1] bg-[#5b96f1]' : 'border-white/10'
                  }`}>
                    {autoReviewType === r.id && <div className="w-2 h-2 rounded-full bg-white" />}
                  </div>
                  <div className="space-y-1">
                    <div className="text-[13px] font-black tracking-tight">{r.label}</div>
                    <div className="text-[10px] font-bold text-[#4e617d] group-hover:text-[#5b96f1] transition-colors uppercase tracking-[0.5px]">{r.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Notes (optional) */}
          <div className="space-y-3">
            <label className="app-text-label !text-[9px] px-1">Additional Context</label>
            <textarea
              value={draft.notes ?? ''}
              onChange={e => set('notes', e.target.value)}
              placeholder="e.g. Shared with roommates, auto-renew date..."
              rows={2}
              className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-5 py-3 text-[13px] text-white placeholder:text-[#2e3f54] focus:outline-none focus:border-[#5b96f1]/50 focus:bg-white/[0.04] transition-all resize-none"
            />
          </div>
        </div>

        {/* Sticky Actions */}
        <div className="shrink-0 p-6 md:p-8 pt-4 pb-8 border-t border-white/[0.04]">
          <div className="flex gap-4">
            <button
              onClick={onClose}
              className="flex-1 h-14 rounded-[20px] text-[14px] font-black uppercase tracking-[1.5px] text-[#4e617d] hover:text-white hover:bg-white/[0.04] transition-all"
            >
              Discard
            </button>
            <button
              onClick={handleSave}
              disabled={!draft.name.trim()}
              className="flex-[2] h-14 rounded-[20px] text-[14px] font-black uppercase tracking-[1.5px] bg-[#5b96f1] text-white hover:bg-[#4a85e0] disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-xl shadow-[#5b96f1]/20 active:scale-[0.98]"
            >
              {isEditMode ? 'Update Event' : 'Create Recurring'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * The fields of a recurring bill or income, shared by the phone sheet (edit in
 * place, like a goal) and the desktop popup. Styled like the other sheets'
 * forms: small grey labels, 44px rounded inputs, plain words.
 */
import { useRef, useState } from 'react';
import type { AutoReviewType, Frequency } from '../../contexts/RulesContext';
import { CategoryPicker } from '../Transactions/CategoryPicker';
import { getCurrencySymbol } from '../../lib/currency';
import type { AmountMode, RecurringDraft } from './recurringDraft';

const QUICK_ICONS = ['🏠', '🚗', '💡', '📱', '🏥', '🍽️', '🎬', '💳', '✈️', '🎓', '🏋️', '💰', '🔄', '📺', '🎵', '☁️'];

const FREQUENCIES: { value: Frequency; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'bi-weekly', label: 'Every 2 weeks' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'annually', label: 'Yearly' },
];

const AMOUNT_MODES: { id: AmountMode; label: string }[] = [
  { id: 'exact', label: 'Always the same' },
  { id: 'range', label: 'Varies a little' },
  { id: 'any', label: 'Varies a lot' },
];

const REVIEW_MODES: { id: AutoReviewType; label: string; hint: string }[] = [
  { id: 'never', label: 'Never', hint: 'I review each payment myself.' },
  { id: 'exact', label: 'If the amount matches', hint: 'A payment of exactly this amount is marked reviewed.' },
  { id: 'always', label: 'Always', hint: 'Every linked payment is marked reviewed.' },
];

const label = 'block text-[10px] font-extrabold uppercase tracking-[1px] text-[#7d8590] mb-1';
const input = 'w-full h-11 rounded-xl bg-white/[0.04] border border-white/10 px-3 text-[15px] font-semibold text-white outline-none focus:border-[#5b96f1]';

export default function RecurringForm({ draft, onChange, currencyCode }: {
  draft: RecurringDraft;
  onChange: (draft: RecurringDraft) => void;
  currencyCode: string;
}) {
  const [iconsOpen, setIconsOpen] = useState(false);
  const [categoryAnchor, setCategoryAnchor] = useState<DOMRect | null | undefined>(undefined);
  const categoryRef = useRef<HTMLButtonElement>(null);
  const set = <K extends keyof RecurringDraft>(key: K, value: RecurringDraft[K]) => onChange({ ...draft, [key]: value });
  const base = Number(draft.amount.replace(',', '.')) || 0;
  const symbol = getCurrencySymbol(currencyCode);
  // An item saved before with a custom cycle keeps it as an option.
  const frequencies = draft.frequency === 'custom' ? [...FREQUENCIES, { value: 'custom' as Frequency, label: 'Custom' }] : FREQUENCIES;

  return (
    <div className="px-4 py-4 space-y-4">
      {/* Icon + name */}
      <div className="flex gap-3">
        <div className="w-16 shrink-0 relative">
          <span className={label}>Icon</span>
          <button
            type="button"
            aria-label="Choose icon"
            onClick={() => setIconsOpen((o) => !o)}
            className="w-full h-11 rounded-xl bg-white/[0.04] border border-white/10 text-[20px] flex items-center justify-center hover:bg-white/[0.07]"
          >
            {draft.icon}
          </button>
        </div>
        <label className="flex-1 min-w-0">
          <span className={label}>Name</span>
          <input
            value={draft.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="e.g. Netflix, Rent"
            className={input}
          />
        </label>
      </div>
      {iconsOpen && (
        <div className="grid grid-cols-8 gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-2 -mt-2">
          {QUICK_ICONS.map((ic) => (
            <button
              key={ic}
              type="button"
              onClick={() => { set('icon', ic); setIconsOpen(false); }}
              className={`h-9 rounded-lg text-[18px] flex items-center justify-center hover:bg-white/10 ${draft.icon === ic ? 'bg-white/10' : ''}`}
            >
              {ic}
            </button>
          ))}
        </div>
      )}

      {/* Amount + cycle */}
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={label}>Amount ({symbol})</span>
          <input
            inputMode="decimal"
            value={draft.amount}
            onChange={(e) => set('amount', e.target.value)}
            placeholder="0,00"
            className={`${input} tabular-nums`}
          />
        </label>
        <label>
          <span className={label}>Repeats</span>
          <select
            value={draft.frequency}
            onChange={(e) => set('frequency', e.target.value as Frequency)}
            className={`${input} appearance-none cursor-pointer`}
          >
            {frequencies.map((f) => <option key={f.value} value={f.value} className="bg-[#161b22]">{f.label}</option>)}
          </select>
        </label>
      </div>

      {/* Next date + category */}
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={label}>Next date</span>
          <input
            type="date"
            value={draft.nextDate}
            onChange={(e) => set('nextDate', e.target.value)}
            className={`${input} [color-scheme:dark]`}
          />
        </label>
        <div>
          <span className={label}>Category</span>
          <button
            ref={categoryRef}
            type="button"
            onClick={() => setCategoryAnchor(categoryRef.current?.getBoundingClientRect() ?? null)}
            className={`${input} flex items-center gap-2 text-left`}
          >
            <span className="text-[16px] shrink-0">{draft.categoryEmoji || '📋'}</span>
            <span className="truncate text-[14px]">{prettyCategory(draft.category)}</span>
          </button>
        </div>
      </div>
      {categoryAnchor !== undefined && (
        <CategoryPicker
          anchorRect={categoryAnchor}
          selectedCategoryLabel={draft.category}
          onSelect={(name, emoji, cls, categoryId) => {
            onChange({ ...draft, category: name, categoryEmoji: emoji, categoryClass: cls, categoryId });
            setCategoryAnchor(undefined);
          }}
          onClose={() => setCategoryAnchor(undefined)}
        />
      )}

      {/* Amount varies */}
      <div>
        <span className={label}>Amount</span>
        <Segmented options={AMOUNT_MODES} value={draft.amountMode} onChange={(v) => set('amountMode', v)} />
        {draft.amountMode === 'range' && base > 0 && (
          <p className="mt-1.5 text-[11px] text-[#7d8590]">
            Between {symbol}{(base * 0.9).toFixed(2)} and {symbol}{(base * 1.1).toFixed(2)}.
          </p>
        )}
      </div>

      {/* Auto-review */}
      <div>
        <span className={label}>Mark payments as reviewed</span>
        <Segmented options={REVIEW_MODES} value={draft.autoReviewType} onChange={(v) => set('autoReviewType', v)} />
        <p className="mt-1.5 text-[11px] text-[#7d8590]">{REVIEW_MODES.find((m) => m.id === draft.autoReviewType)?.hint}</p>
      </div>

      {/* Notes */}
      <label className="block">
        <span className={label}>Notes</span>
        <textarea
          value={draft.notes}
          onChange={(e) => set('notes', e.target.value)}
          placeholder="Optional"
          rows={2}
          className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5 text-[14px] text-white outline-none focus:border-[#5b96f1] resize-none"
        />
      </label>
    </div>
  );
}

function prettyCategory(name: string): string {
  if (!name) return 'Uncategorized';
  return name === name.toUpperCase() ? name.charAt(0) + name.slice(1).toLowerCase() : name;
}

function Segmented<T extends string>({ options, value, onChange }: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex rounded-xl bg-white/[0.04] border border-white/10 p-1 gap-1" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`flex-1 min-h-9 px-2 py-1.5 rounded-lg text-[12px] font-semibold leading-tight transition-colors ${
            value === o.id ? 'bg-[#5b96f1] text-white' : 'text-[#8a94a6] hover:text-white'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

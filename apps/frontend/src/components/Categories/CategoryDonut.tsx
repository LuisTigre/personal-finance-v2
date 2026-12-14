/**
 * The spending ring on the Categories page, which can be tapped:
 * - the first tap on a slice only describes it: the centre shows its name,
 *   amount and share, and the other slices fade;
 * - a second tap on the same slice opens a category with subcategories into
 *   them, and opens the details of anything else;
 * - tapping the centre goes back up one step.
 * At the top the ring is filled against the month's budget (as before); inside
 * a category it is split by its subcategories, so the whole ring is that
 * category's spending.
 */
import { useState } from 'react';
import type { Category } from './CategoriesList';

interface Slice {
  id: string;
  label: string;
  emoji: string;
  amount: number;
  color: string;
  opacity: number;
  /** Category to open on a second tap (none for "no subcategory"). */
  openId?: string;
}

interface Props {
  categories: Category[];
  totalBudget: number;
  /** The category the ring is opened into, or null for all categories. */
  focusId: string | null;
  onFocusChange: (id: string | null) => void;
  onOpen: (id: string) => void;
  formatAmount: (n: number) => string;
}

const RADIUS = 40;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 1.2;

export default function CategoryDonut({ categories, totalBudget, focusId, onFocusChange, onOpen, formatAmount }: Props) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const focused = focusId ? categories.find((c) => c.id === focusId) ?? null : null;

  let slices: Slice[];
  let whole: number;
  if (focused) {
    const subs = (focused.subcategories ?? []).filter((s) => s.spent > 0).sort((a, b) => b.spent - a.spent);
    // Shades of the parent's colour, so the subcategories still read as one category.
    slices = subs.map((s, i) => ({
      id: s.id,
      label: s.label,
      emoji: s.emoji,
      amount: s.spent,
      color: focused.color,
      opacity: 1 - (i * 0.6) / Math.max(1, subs.length),
      openId: s.id,
    }));
    const direct = focused.spent - subs.reduce((sum, s) => sum + s.spent, 0);
    if (direct > 0.005) {
      slices.push({ id: `${focused.id}:direct`, label: `${focused.label} (no subcategory)`, emoji: focused.emoji, amount: direct, color: '#64748b', opacity: 1, openId: focused.id });
    }
    whole = focused.spent;
  } else {
    slices = categories
      .filter((c) => c.spent > 0)
      .sort((a, b) => b.spent - a.spent)
      .map((c) => ({ id: c.id, label: c.label, emoji: c.emoji, amount: c.spent, color: c.color, opacity: 1, openId: c.id }));
    const spent = slices.reduce((sum, s) => sum + s.amount, 0);
    whole = Math.max(totalBudget, spent);
  }

  const active = slices.find((s) => s.id === activeId) ?? null;
  const spentTotal = slices.reduce((sum, s) => sum + s.amount, 0);

  const tapSlice = (slice: Slice) => {
    // First tap only describes the slice.
    if (activeId !== slice.id) {
      setActiveId(slice.id);
      return;
    }
    // Second tap: a category with subcategories opens up into them; anything else opens its details.
    if (!focused) {
      const cat = categories.find((c) => c.id === slice.id);
      if ((cat?.subcategories ?? []).some((s) => s.spent > 0)) {
        setActiveId(null);
        onFocusChange(slice.id);
        return;
      }
    }
    if (slice.openId) onOpen(slice.openId);
  };

  const tapCentre = () => {
    if (activeId) setActiveId(null);
    else if (focused) onFocusChange(null);
  };

  let offset = 0;
  return (
    <div className="relative w-40 h-40" onClick={(e) => e.stopPropagation()}>
      <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="white" strokeWidth="10" strokeOpacity="0.05" />
        {whole > 0 &&
          slices.map((slice) => {
            const length = (slice.amount / whole) * CIRCUMFERENCE;
            const drawn = slices.length > 1 ? Math.max(0.6, length - GAP) : length;
            const dashOffset = -offset;
            offset += length;
            const dimmed = active && active.id !== slice.id;
            return (
              <circle
                key={slice.id}
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                stroke={slice.color}
                strokeOpacity={dimmed ? 0.25 : slice.opacity}
                strokeWidth={active?.id === slice.id ? 15 : 12}
                strokeDasharray={`${drawn} ${CIRCUMFERENCE}`}
                strokeDashoffset={dashOffset}
                className="cursor-pointer transition-all duration-300"
                onClick={() => tapSlice(slice)}
              >
                <title>{`${slice.label}: ${formatAmount(slice.amount)}`}</title>
              </circle>
            );
          })}
      </svg>
      <button
        type="button"
        onClick={tapCentre}
        className="absolute inset-[22%] rounded-full flex flex-col items-center justify-center text-center leading-tight"
        aria-label={active ? 'Clear selection' : focused ? 'Back to all categories' : 'Spending by category'}
      >
        {active ? (
          <>
            <span className="text-[18px]">{active.emoji}</span>
            <span className="max-w-full truncate text-[10px] font-semibold text-white/80">{active.label}</span>
            <span className="text-[12px] font-bold text-white tabular-nums">{formatAmount(active.amount)}</span>
            {spentTotal > 0 && <span className="text-[9px] text-[#7d8590]">{Math.round((active.amount / spentTotal) * 100)}%</span>}
          </>
        ) : focused ? (
          <>
            <span className="text-[18px]">{focused.emoji}</span>
            <span className="max-w-full truncate text-[10px] font-semibold text-white/80">{focused.label}</span>
            <span className="mt-0.5 flex items-center text-[9px] text-[#7d8590]">
              <span className="material-symbols-outlined text-[11px] leading-none">arrow_back</span>All
            </span>
          </>
        ) : null}
      </button>
    </div>
  );
}

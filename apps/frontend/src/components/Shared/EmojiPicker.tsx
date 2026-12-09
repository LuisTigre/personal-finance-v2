import { useMemo, useState } from 'react';
import { useEmojiDataset } from '../../hooks/useEmojiDataset';

interface EmojiPickerProps {
  value?: string;
  onSelect: (emoji: string) => void;
  onClose?: () => void;
  className?: string;
  placeholder?: string;
}

const DEFAULT_QUICK_EMOJIS = ['🏆', '🍔', '🏋️', '🎆', '🚗', '💳', '🎋', '🎁', '🎮', '🕹️', '✂️', '💼', '☂️', '🏖️', '✈️', '🎨', '🎸', '👟', '🍕', '☕', '🏠', '🛒', '🚲'];

export default function EmojiPicker({
  value,
  onSelect,
  onClose,
  className = '',
  placeholder = 'Search emoji (food, travel, work...)',
}: EmojiPickerProps) {
  const [query, setQuery] = useState('');
  const { rows, loading } = useEmojiDataset(query, query ? 240 : 180);

  const displayRows = useMemo(() => {
    if (query.trim()) {
      return rows;
    }

    const seen = new Set<string>();
    const quick = DEFAULT_QUICK_EMOJIS.map((emoji) => ({ emoji, name: '', group: '', subgroup: '', keywords: [] as string[] }))
      .filter((item) => {
        if (seen.has(item.emoji)) return false;
        seen.add(item.emoji);
        return true;
      });

    const rest = rows.filter((row) => {
      if (seen.has(row.emoji)) return false;
      seen.add(row.emoji);
      return true;
    });

    return [...quick, ...rest];
  }, [rows, query]);

  return (
    <div className={`w-[320px] bg-dark-neutral-surface border border-dark-neutral-border rounded-2xl shadow-3xl p-4 animate-in fade-in zoom-in-95 ${className}`}>
      <div className="mb-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className="w-full h-9 rounded-lg bg-white/[0.04] border border-white/10 px-3 text-[12px] font-semibold text-white placeholder-white/35 focus:outline-none focus:border-[#5b96f1]/60"
        />
      </div>

      <div className="grid grid-cols-6 gap-2 max-h-[210px] overflow-y-auto no-scrollbar pr-1">
        {displayRows.map((row) => (
          <button
            key={`${row.emoji}-${row.name}`}
            type="button"
            title={row.name || row.emoji}
            aria-label={row.name || row.emoji}
            className={`w-10 h-10 flex items-center justify-center text-[22px] rounded-lg hover:bg-white/10 transition-all ${value === row.emoji ? 'bg-white/10 border border-[#5b96f1]/50' : 'border border-transparent'}`}
            onClick={() => {
              onSelect(row.emoji);
              onClose?.();
            }}
          >
            {row.emoji}
          </button>
        ))}
      </div>

      {!loading && displayRows.length === 0 && (
        <p className="mt-3 text-[11px] font-semibold text-white/50">No emoji found for that keyword.</p>
      )}
    </div>
  );
}

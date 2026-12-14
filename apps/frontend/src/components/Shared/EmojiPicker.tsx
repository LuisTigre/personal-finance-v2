import { useMemo, useState } from 'react';
import { useEmojiDataset } from '../../hooks/useEmojiDataset';
import { FINANCE_EMOJI_GROUPS, searchFinanceEmojis } from '../../lib/financeEmojis';

interface EmojiPickerProps {
  value?: string;
  onSelect: (emoji: string) => void;
  onClose?: () => void;
  className?: string;
  placeholder?: string;
}

export default function EmojiPicker({
  value,
  onSelect,
  onClose,
  className = '',
  placeholder = 'Search: internet, rent, salário, gym…',
}: EmojiPickerProps) {
  const [query, setQuery] = useState('');
  const searching = query.trim().length > 0;
  const { rows, loading } = useEmojiDataset(query, searching ? 240 : 400);

  // Searching: everyday money words first (internet → 🛜), then the full list.
  // Browsing: the finance groups, then everything else.
  const sections = useMemo(() => {
    const seen = new Set<string>();
    const take = (items: { emoji: string; name: string }[]) =>
      items.filter((item) => (seen.has(item.emoji) ? false : (seen.add(item.emoji), true)));

    if (searching) {
      const finance = searchFinanceEmojis(query).map((item) => ({ emoji: item.emoji, name: item.words[0] ?? '' }));
      return [{ label: '', items: take([...finance, ...rows.map((r) => ({ emoji: r.emoji, name: r.name }))]) }];
    }
    const groups = FINANCE_EMOJI_GROUPS.map((group) => ({
      label: group.label,
      items: take(group.items.map((item) => ({ emoji: item.emoji, name: item.words[0] ?? '' }))),
    }));
    return [...groups, { label: 'More', items: take(rows.map((r) => ({ emoji: r.emoji, name: r.name }))) }];
  }, [rows, query, searching]);

  const empty = sections.every((section) => section.items.length === 0);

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

      <div className="max-h-[260px] overflow-y-auto no-scrollbar pr-1 space-y-3">
        {sections.map((section) => section.items.length > 0 && (
          <div key={section.label || 'results'}>
            {section.label && (
              <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-[1px] text-[#7d8590]">{section.label}</p>
            )}
            <div className="grid grid-cols-6 gap-2">
              {section.items.map((item) => (
                <button
                  key={item.emoji}
                  type="button"
                  title={item.name || item.emoji}
                  aria-label={item.name || item.emoji}
                  className={`w-10 h-10 flex items-center justify-center text-[22px] rounded-lg hover:bg-white/10 transition-all ${value === item.emoji ? 'bg-white/10 border border-[#5b96f1]/50' : 'border border-transparent'}`}
                  onClick={() => {
                    onSelect(item.emoji);
                    onClose?.();
                  }}
                >
                  {item.emoji}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {!loading && empty && (
        <p className="mt-3 text-[11px] font-semibold text-white/50">No emoji found for that word.</p>
      )}
    </div>
  );
}

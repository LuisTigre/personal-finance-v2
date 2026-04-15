import { useState } from 'react';
import type { Transaction } from '../data/transactions';

interface Props {
  transaction: Transaction | null;
}

// ─── Static similar-transaction data ─────────────────────────────────────────
interface SimilarItem {
  day: string;
  name: string;
  account?: string;
  category?: string;
  categoryEmoji?: string;
  categoryClass?: string;
  amount: string;
}

interface SimilarGroup {
  month: string;
  total: string;
  items: SimilarItem[];
}

const SIMILAR: Record<string, SimilarGroup[]> = {
  'Chipotle Mexican Grill': [
    {
      month: 'November 2025', total: '($54.48)',
      items: [
        { day: 'WED, NOV 5', name: 'Chipotle Mexican Grill', amount: '$23.87' },
        { day: 'SUN, NOV 2', name: 'Chipotle Mexican Grill', amount: '$24.04' },
      ],
    },
    {
      month: 'October 2025', total: '($123.76)',
      items: [
        { day: 'TUE, OCT 28', name: 'Chipotle Mexican Grill', account: 'Freedom Unlimi...', categoryEmoji: '🍔', category: 'FOOD', categoryClass: 'bg-cat-food/15 text-cat-food', amount: '$23.87' },
        { day: 'FRI, OCT 24', name: 'Chipotle Mexican Grill', account: 'Freedom Unlimi...', amount: '$24.04' },
      ],
    },
  ],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold text-[#4e617d] uppercase tracking-[0.8px] mb-2">
      {children}
    </p>
  );
}

function Sep() {
  return <div className="border-t border-[#1e293b] my-5" />;
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function TransactionDetail({ transaction }: Props) {
  const [note, setNote] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [addingTag, setAddingTag] = useState(false);

  if (!transaction) {
    return (
      <div className="w-full h-full flex items-center justify-center text-[#4e617d] font-manrope">
        <div className="text-center">
          <span className="material-symbols-outlined text-5xl block mb-3 opacity-20">receipt_long</span>
          <p className="text-sm opacity-50">Select a transaction to view details</p>
        </div>
      </div>
    );
  }

  const similar = SIMILAR[transaction.merchant] ?? [];

  function commitTag(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && newTag.trim()) {
      setTags((t) => [...t, newTag.trim()]);
      setNewTag('');
      setAddingTag(false);
    }
    if (e.key === 'Escape') { setAddingTag(false); setNewTag(''); }
  }

  return (
    <div className="w-full h-full flex flex-col overflow-hidden font-manrope">
      <div className="flex-1 overflow-y-auto px-7 py-5">

        {/* Date + status */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5 text-[#4e617d] text-xs">
            <span className="material-symbols-outlined text-[13px]">calendar_today</span>
            <span>{transaction.date}</span>
          </div>
          <span className="text-[11px] font-semibold text-[#4e617d] border border-[#1e293b] rounded px-2 py-[3px]">
            Pending
          </span>
        </div>

        {/* Merchant + Amount */}
        <div className="flex items-start justify-between mb-6">
          <h2 className="text-[22px] font-bold text-white leading-tight">{transaction.merchant}</h2>
          <div className="ml-4 flex-shrink-0 text-right">
            <span className={`text-[22px] font-bold tabular-nums ${transaction.income ? 'text-[#22c55e]' : 'text-white'}`}>
              {transaction.income ? '+' : ''}{transaction.amount}
            </span>
          </div>
        </div>

        {/* ── Category + Account (display only — no picker here) ── */}
        <div className="flex items-end gap-8">
          <div>
            <FieldLabel>Category</FieldLabel>
            {transaction.category ? (
              <span className={`category-tag flex items-center gap-1.5 ${transaction.categoryClass}`}>
                {transaction.categoryEmoji} {transaction.category}
              </span>
            ) : (
              <span className="text-[12px] text-[#2d3b4f] italic">Uncategorized</span>
            )}
          </div>

          <div>
            <FieldLabel>Account</FieldLabel>
            <button className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#8a94a6] border border-[#1e293b] rounded-lg px-2.5 py-[6px] bg-white/[0.03] hover:bg-white/[0.06] transition-colors">
              <span className="w-[7px] h-[7px] rounded-full bg-[#007aff] flex-shrink-0" />
              {transaction.account || '—'}
            </button>
          </div>
        </div>

        <Sep />

        {/* Goal */}
        <div>
          <FieldLabel>Goal</FieldLabel>
          <button className="w-8 h-8 rounded-full border border-[#1e293b] flex items-center justify-center text-[#4e617d] hover:bg-white/[0.05] hover:text-white transition-all">
            <span className="material-symbols-outlined text-[16px]">add</span>
          </button>
        </div>

        <Sep />

        {/* Notes */}
        <div>
          <FieldLabel>Notes</FieldLabel>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a note..."
            rows={3}
            className="w-full bg-[#0a101d] border border-[#1e293b] rounded-lg p-3 text-[13px] text-white placeholder-[#2d3b4f] resize-none focus:outline-none focus:ring-1 focus:ring-[#4e96f1]/40 transition-all"
          />
        </div>

        <Sep />

        {/* Tags */}
        <div>
          <FieldLabel>Tags</FieldLabel>
          <div className="flex flex-wrap items-center gap-2">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#4e96f1] bg-[#4e96f1]/10 border border-[#4e96f1]/20 rounded-full px-2.5 py-1"
              >
                {tag}
                <button onClick={() => setTags((t) => t.filter((x) => x !== tag))} className="text-[#4e96f1]/60 hover:text-[#4e96f1] ml-0.5">×</button>
              </span>
            ))}
            {addingTag ? (
              <input
                autoFocus
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={commitTag}
                onBlur={() => { setAddingTag(false); setNewTag(''); }}
                placeholder="tag name…"
                className="text-xs bg-transparent border-b border-[#4e96f1] outline-none text-white placeholder-[#2d3b4f] w-24"
              />
            ) : (
              <button
                onClick={() => setAddingTag(true)}
                className="inline-flex items-center gap-1 text-xs text-[#4e617d] hover:text-white transition-colors"
              >
                <span className="material-symbols-outlined text-[13px]">sell</span>
                Add tag
              </button>
            )}
          </div>
        </div>

        {/* Similar Transactions */}
        {similar.length > 0 && (
          <>
            <Sep />
            <div>
              <h3 className="text-[13px] font-bold text-white mb-4">Similar transactions</h3>
              {similar.map((group) => (
                <div key={group.month} className="mb-5">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[13px] font-semibold text-white">{group.month}</span>
                    <span className="text-[12px] text-[#4e617d]">{group.total}</span>
                  </div>
                  {group.items.map((item, i) => (
                    <div key={i}>
                      <div className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[1px] py-1">{item.day}</div>
                      <div className="flex items-center py-2 hover:bg-white/[0.025] rounded-lg -mx-2 px-2 cursor-pointer transition-colors">
                        <div className="w-[14px] h-[14px] border border-[#2d3b4f] rounded-[3px] flex-shrink-0 mr-3" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[13px] font-semibold text-white truncate">{item.name}</span>
                            {item.account && <span className="text-[11px] text-[#4e617d] truncate">{item.account}</span>}
                          </div>
                          {item.category && (
                            <span className={`category-tag inline-flex items-center gap-1 mt-0.5 ${item.categoryClass}`}>
                              {item.categoryEmoji} {item.category}
                            </span>
                          )}
                        </div>
                        <span className="text-[13px] font-bold text-white ml-3 flex-shrink-0 tabular-nums">{item.amount}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}

        <div className="h-6" />
      </div>
    </div>
  );
}

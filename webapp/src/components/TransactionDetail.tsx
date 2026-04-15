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

export default function TransactionDetail({ transaction }: Props) {
  const [note, setNote] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [addingTag, setAddingTag] = useState(false);

  if (!transaction) {
    return (
      <div className="w-full h-full flex items-center justify-center text-[#486e9e] font-manrope bg-[#020914]/30">
        <div className="text-center opacity-40">
          <span className="material-symbols-outlined text-[64px] block mb-4">analytics</span>
          <p className="text-[14px] font-bold tracking-tight uppercase tracking-[1px]">Select a transaction to deep-dive</p>
        </div>
      </div>
    );
  }

  const similar = SIMILAR[transaction.merchant] ?? [];

  return (
    <div className="w-full h-full flex flex-col bg-[#020914] font-manrope overflow-hidden">

      {/* ── Top Header Bar ── */}
      <div className="flex-shrink-0 px-10 py-6 border-b border-white/[0.03] flex items-center justify-between">
        <h3 className="text-[18px] font-extrabold text-white tracking-tight">Regular transaction</h3>
        <div className="flex items-center gap-3">
          <button title="Split" className="flex items-center gap-2 px-4 h-10 rounded-xl bg-[#0a1425] border border-white/5 text-[13px] font-bold text-[#8a94a6] hover:text-white transition-all shadow-sm">
            <span className="material-symbols-outlined text-[18px]">call_split</span>
            <span>Split</span>
          </button>
          <button title="Recurring" className="flex items-center gap-2 px-4 h-10 rounded-xl bg-[#0a1425] border border-white/5 text-[13px] font-bold text-[#8a94a6] hover:text-white transition-all shadow-sm">
            <span className="material-symbols-outlined text-[18px]">cached</span>
            <span>Recurring</span>
          </button>
          <button className="w-10 h-10 rounded-xl bg-[#0a1425] border border-white/5 flex items-center justify-center text-[#8a94a6] hover:text-white transition-all shadow-sm">
            <span className="material-symbols-outlined text-[20px]">more_horiz</span>
          </button>
        </div>
      </div>

      {/* ── Scrollable Content Area ── */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-10 pt-12 pb-24 space-y-12">

        {/* Transaction Identity Section */}
        <section className="space-y-1">
          {/* Top Row: Date | Pending */}
          <div className="flex justify-between items-center mb-1">
            <div className="flex items-center gap-2 text-[#4e617d]">
              <span className="material-symbols-outlined text-[18px]">calendar_today</span>
              <span className="text-[14px] font-bold">{transaction.date}</span>
            </div>
            <span className="text-[14px] font-extrabold text-[#4e617d]">Pending</span>
          </div>

          {/* Bottom Row: Merchant | Amount */}
          <div className="flex justify-between items-start">
            <h1 className="text-[32px] font-extrabold text-white tracking-tight leading-tight">
              {transaction.merchant}
            </h1>
            <div className="text-right flex items-baseline gap-1 mt-1">
              <span className="text-[18px] font-bold text-white/30 tabular-nums">$</span>
              <h2 className="text-[42px] font-extrabold text-white tracking-tighter tabular-nums leading-none">
                {transaction.amount.replace('$', '')}
              </h2>
            </div>
          </div>
        </section>

        {/* Meta Section: Category, Account then Goal below */}
        <section className="space-y-8 pt-6">
          <div className="grid grid-cols-2 gap-8">
            <div className="flex flex-col gap-3">
              <label className="text-[12px] font-extrabold text-[#4e617d]">Category</label>
              <div className={`inline-flex self-start items-center gap-2 px-4 h-11 rounded-2xl text-[11px] font-extrabold uppercase tracking-[0.5px] border border-white/5 shadow-sm ${transaction.categoryClass || 'bg-white/5 text-white'}`}>
                <span className="text-[14px]">{transaction.categoryEmoji}</span>
                {transaction.category || 'UNCATEGORIZED'}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <label className="text-[12px] font-extrabold text-[#4e617d]">Account</label>
              <button className="flex items-center gap-3 px-5 h-11 rounded-xl bg-[#1e6ecd] text-white shadow-xl hover:bg-[#2577da] transition-all whitespace-nowrap self-start">
                <div className="w-5 h-5 rounded-full bg-white flex items-center justify-center text-[#1e6ecd]">
                  <span className="material-symbols-outlined text-[14px] font-extrabold">stat_0</span>
                </div>
                <span className="text-[14px] font-bold truncate max-w-[120px]">{transaction.account}</span>
              </button>
            </div>
          </div>

          {/* Goal Interaction */}
          <div className="flex flex-col gap-4">
            <label className="text-[12px] font-extrabold text-[#4e617d]">Goal</label>
            <div className="flex flex-wrap gap-3">
              <button
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-[13px] font-bold text-[#486e9e] hover:text-white transition-all group self-start"
              >
                <span className="material-symbols-outlined text-[18px]">add</span>
                <span>Add Goal</span>
              </button>
            </div>
          </div>
        </section>

        <div className="h-px bg-white/[0.03]" />

        {/* ── Notes ── */}
        <div className="flex flex-col gap-4">
          <label className="text-[12px] font-extrabold text-[#4e617d]">Notes</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add details about this purchase..."
            className="w-full h-24 bg-white/[0.02] border border-white/5 rounded-2xl p-4 text-[14px] font-bold text-white placeholder-white/10 focus:outline-none focus:border-[#5b96f1] transition-all resize-none shadow-inner"
          />
        </div>

        {/* ── Tags ── */}
        <div className="flex flex-col gap-4">
          <label className="text-[12px] font-extrabold text-[#4e617d]">Tags</label>
          <div className="flex flex-wrap gap-3">
            {tags.map(t => (
              <span key={t} className="px-3 py-1 rounded-lg bg-[#5b96f1]/10 border border-[#5b96f1]/20 text-[11px] font-extrabold text-[#5b96f1] uppercase">{t}</span>
            ))}
            <div className="flex flex-col gap-4">
              <button
                onClick={() => setAddingTag(true)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-[13px] font-bold text-[#486e9e] hover:text-white transition-all group self-start"
              >
                <span className="material-symbols-outlined text-[18px]">sell</span>
                <span>Add tag</span>
              </button>
            </div>
          </div>
        </div>

        <div className="h-px bg-white/[0.03]" />

        {/* ── Merchant History ── */}
        <section className="pb-10">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-[18px] font-extrabold text-white">Merchant History</h3>
            <button className="text-[13px] font-bold text-[#5b96f1] hover:text-white transition-colors">See all history</button>
          </div>

          <div className="space-y-8">
            {similar.map(group => (
              <div key={group.month}>
                <div className="flex items-center justify-between mb-6 border-b border-white/[0.05] pb-3">
                  <span className="text-[13px] font-extrabold text-[#4e617d] uppercase tracking-[1px]">{group.month}</span>
                  <span className="text-[18px] font-extrabold text-white tabular-nums">{group.total.replace('(', '').replace(')', '')}</span>
                </div>
                <div className="space-y-6">
                  {group.items.map((item, i) => (
                    <div key={i}>
                      <span className="text-[10px] font-extrabold text-[#4e617d] uppercase tracking-[1.5px] mb-2 block ml-1">{item.day}</span>
                      <div className="flex items-center px-4 py-3 rounded-xl hover:bg-white/[0.03] transition-all cursor-pointer group border-l-4 border-transparent hover:border-[#5b96f1]/30">
                        {/* Checkbox */}
                        <div className="w-5 h-5 rounded-md border border-[#1e293b] mr-4 flex-shrink-0 flex items-center justify-center text-transparent group-hover:border-[#5b96f1]/50 transition-all">
                          <span className="material-symbols-outlined text-[14px]">check</span>
                        </div>

                        {/* Name & Account */}
                        <div className="flex-1 min-w-0 flex items-center gap-3">
                          <span className="text-[14px] font-bold text-white truncate">{item.name}</span>
                          {item.account && (
                            <>
                              <div className="w-[1px] h-3 bg-white/10" />
                              <span className="text-[12px] font-bold text-[#486e9e] truncate">{item.account}</span>
                            </>
                          )}
                        </div>

                        {/* Category Tag */}
                        <div className="w-32 shrink-0 px-4 flex justify-end">
                          {item.category && (
                            <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-extrabold uppercase tracking-[0.5px] ${item.categoryClass} border border-white/5`}>
                              <span className="text-[12px]">{item.categoryEmoji}</span>
                              <span className="truncate">{item.category}</span>
                            </div>
                          )}
                        </div>

                        {/* Amount */}
                        <span className="text-[14px] font-extrabold text-white tabular-nums w-20 text-right">{item.amount}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {similar.length === 0 && (
              <div className="py-12 text-center rounded-3xl border-2 border-dashed border-white/5 opacity-40">
                <p className="text-[13px] font-bold text-[#486e9e]">No other history for this merchant</p>
              </div>
            )}
          </div>
        </section>
      </div>

    </div>
  );
}

function HeaderButton({ icon, label }: { icon?: string; label: string }) {
  return (
    <button className="flex items-center gap-2 px-4 h-10 rounded-xl bg-white/[0.03] border border-white/5 text-[13px] font-bold text-[#8a94a6] hover:text-white transition-all">
      {icon && <span className="material-symbols-outlined text-[18px]">{icon}</span>}
      {label}
    </button>
  );
}

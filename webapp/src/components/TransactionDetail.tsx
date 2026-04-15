import { useState, useRef, useEffect } from 'react';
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

  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimeout = useRef<NodeJS.Timeout | null>(null);

  // Sync scroll indicator
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handleScroll = () => {
      // Track progress
      const scrollRange = el.scrollHeight - el.clientHeight;
      if (scrollRange > 0) {
        setScrollProgress(el.scrollTop / scrollRange);
      }

      // Action tracking (Fade in)
      setIsScrolling(true);
      
      // Clear previous timeout and set new one to fade out
      if (scrollTimeout.current) clearTimeout(scrollTimeout.current);
      scrollTimeout.current = setTimeout(() => {
        setIsScrolling(false);
      }, 1000);
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', handleScroll);
      if (scrollTimeout.current) clearTimeout(scrollTimeout.current);
    };
  }, [transaction]);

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
    <div className="w-full h-full flex flex-col bg-[#020914] font-manrope overflow-hidden relative">
      
      {/* ── Transitioning Scroll Indicator (Visible ONLY on Action) ── */}
      <div className="absolute top-[48px] bottom-4 left-0 w-px z-[100] pointer-events-none">
        <div 
          className={`absolute left-0 w-[4px] h-12 bg-[#334155] rounded-full -translate-x-1/2 transition-all duration-500 shadow-[0_0_8px_rgba(0,0,0,0.5)] ${isScrolling ? 'opacity-70 scale-x-100' : 'opacity-0 scale-x-50'}`}
          style={{ 
            top: `${scrollProgress * 100}%`,
            marginTop: scrollProgress > 0.5 ? '-48px' : '0px'
          }}
        />
      </div>

      {/* ── Scrollable Content Area ── */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto no-scrollbar px-6 pt-3 pb-8 space-y-4"
      >

        {/* Transaction Identity Section */}
        <section className="space-y-0.5">
          {/* Top Row: Date | Pending */}
          <div className="flex justify-between items-center mb-0.5">
            <div className="flex items-center gap-1.5 text-[#4e617d]">
              <span className="material-symbols-outlined text-[14px]">calendar_today</span>
              <span className="text-[12px] font-bold tracking-tight">{transaction.date}</span>
            </div>
            <span className="text-[11px] font-extrabold text-[#4e617d] uppercase tracking-[1px]">Pending</span>
          </div>

          {/* Bottom Row: Merchant | Amount */}
          <div className="flex justify-between items-end">
            <h1 className="text-[20px] font-extrabold text-white tracking-tight leading-[1.1] max-w-[280px]">
              {transaction.merchant}
            </h1>
            <div className="text-right flex items-baseline gap-1">
              <span className="text-[14px] font-bold text-white/20 tabular-nums">$</span>
              <h2 className="text-[28px] font-extrabold text-white tracking-tighter tabular-nums leading-none">
                {transaction.amount.replace('$', '')}
              </h2>
            </div>
          </div>
        </section>

        {/* ── High-Density Tabs ── */}
        <nav className="flex items-center gap-5 border-b border-white/[0.03]">
          {['Overview', 'History', 'Insights'].map((tab, idx) => (
            <button 
              key={tab}
              className={`pb-1.5 text-[10px] font-extrabold uppercase tracking-[1px] transition-all relative
                ${idx === 0 ? 'text-white' : 'text-[#4e617d] hover:text-white/60'}
              `}
            >
              {tab}
              {idx === 0 && <div className="absolute bottom-[-1px] left-0 right-0 h-0.5 bg-[#5b96f1] rounded-full" />}
            </button>
          ))}
        </nav>

        {/* Meta Section: Category, Account then Goal below */}
        <section className="space-y-4 pt-1">
          <div className="grid grid-cols-2 gap-6">
            <div className="flex flex-col gap-1.5">
              <label className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[0.5px]">Category</label>
              <div className={`inline-flex self-start items-center gap-1.5 px-2.5 h-7 rounded-lg text-[9px] font-extrabold uppercase tracking-[0.5px] border border-white/5 shadow-sm ${transaction.categoryClass || 'bg-white/5 text-white'}`}>
                <span className="text-[12px]">{transaction.categoryEmoji}</span>
                {transaction.category || 'UNCATEGORIZED'}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[0.5px]">Account</label>
              <button className="flex items-center gap-2 px-2.5 h-7 rounded-lg bg-[#1e6ecd] text-white shadow-lg hover:bg-[#2577da] transition-all whitespace-nowrap self-start">
                <div className="w-3.5 h-3.5 rounded-full bg-white flex items-center justify-center text-[#1e6ecd]">
                  <span className="material-symbols-outlined text-[10px] font-extrabold">account_balance</span>
                </div>
                <span className="text-[10px] font-bold truncate max-w-[80px]">{transaction.account}</span>
              </button>
            </div>
          </div>

          {/* Goal Interaction */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[0.5px]">Goal</label>
            <div className="flex flex-wrap gap-2">
              <button
                className="flex items-center gap-1 px-2.5 h-7 rounded-lg bg-white/[0.03] border border-white/5 text-[10px] font-bold text-[#486e9e] hover:text-white transition-all group self-start"
              >
                <span className="material-symbols-outlined text-[14px]">add</span>
                <span>Add Goal</span>
              </button>
            </div>
          </div>
        </section>

        <div className="h-px bg-white/[0.03]" />

        {/* ── Notes ── */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[0.5px]">Notes</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add details..."
            className="w-full h-16 bg-white/[0.02] border border-white/5 rounded-xl p-3 text-[12px] font-bold text-white placeholder-white/10 focus:outline-none focus:border-[#5b96f1] transition-all resize-none shadow-inner"
          />
        </div>

        {/* ── Tags ── */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[0.5px]">Tags</label>
          <div className="flex flex-wrap gap-2">
            {tags.map(t => (
              <span key={t} className="px-2 py-0.5 rounded-md bg-[#5b96f1]/10 border border-[#5b96f1]/20 text-[9px] font-extrabold text-[#5b96f1] uppercase">{t}</span>
            ))}
            <button
              onClick={() => setAddingTag(true)}
              className="flex items-center gap-1.5 px-2.5 h-7 rounded-lg bg-white/[0.03] border border-white/5 text-[10px] font-bold text-[#486e9e] hover:text-white transition-all group self-start"
            >
              <span className="material-symbols-outlined text-[14px]">sell</span>
              <span>Add tag</span>
            </button>
          </div>
        </div>

        <div className="h-px bg-white/[0.03] !my-2" />

        {/* ── Merchant History ── */}
        <section className="pb-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[15px] font-extrabold text-white">Merchant History</h3>
            <button className="text-[11px] font-bold text-[#5b96f1] hover:text-white transition-colors">See all</button>
          </div>

          <div className="space-y-8">
            {similar.map(group => (
              <div key={group.month}>
                <div className="flex items-center justify-between mb-6 border-b border-white/[0.05] pb-3">
                  <span className="text-[13px] font-extrabold text-[#4e617d] uppercase tracking-[1px]">{group.month}</span>
                  <span className="text-[18px] font-extrabold text-white tabular-nums">{group.total.replace('(', '').replace(')', '')}</span>
                </div>
                <div className="space-y-1">
                  {group.items.map((item, i) => (
                    <div key={i}>
                      <span className="table-text-header mb-1 block ml-1">{item.day}</span>
                      <div className="table-row-condensed hover:bg-white/[0.03] px-4">
                        {/* Checkbox */}
                        <div className="w-4 h-4 rounded border border-[#1e293b] mr-4 flex-shrink-0 flex items-center justify-center text-transparent group-hover:border-[#5b96f1]/50 transition-all">
                          <span className="material-symbols-outlined text-[12px]">check</span>
                        </div>

                        {/* Name & Account */}
                        <div className="flex-1 min-w-0 flex items-center gap-2">
                          <span className="table-text-primary text-white">{item.name}</span>
                          {item.account && (
                            <>
                              <div className="w-[1px] h-2.5 bg-white/10" />
                              <span className="table-text-secondary">{item.account}</span>
                            </>
                          )}
                        </div>

                        {/* Category Tag */}
                        <div className="w-28 shrink-0 px-2 flex justify-end">
                          {item.category && (
                            <div className={`table-tag-condensed ${item.categoryClass} !text-[8px]`}>
                              <span className="text-[11px]">{item.categoryEmoji}</span>
                              <span className="truncate">{item.category}</span>
                            </div>
                          )}
                        </div>

                        {/* Amount */}
                        <span className="table-text-amount !w-20">{item.amount}</span>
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

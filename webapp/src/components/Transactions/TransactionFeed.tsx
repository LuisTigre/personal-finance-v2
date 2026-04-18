import { useState, useRef, useEffect } from 'react';
import type { TransactionGroup } from '../../data/transactions';
import TransactionRow from './TransactionRow';

interface Props {
  groups: TransactionGroup[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCategoryChange?: (id: string, category: string, categoryEmoji: string, categoryClass: string) => void;
}

export default function TransactionFeed({ groups, selectedId, onSelect, onCategoryChange }: Props) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'All' | 'Unreviewed' | 'Income'>('All');
  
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
  }, [groups]);

  return (
    <div className="flex flex-col w-full h-full overflow-hidden bg-[#010810]/50 relative">
      
      {/* ── Transitioning Scroll Indicator (Visible ONLY on Action) ── */}
      <div className="absolute top-[72px] bottom-[116px] right-0 w-px z-[100] pointer-events-none">
        <div 
          className={`absolute right-0 w-[4px] h-12 bg-[#334155] rounded-full translate-x-1/2 transition-all duration-500 shadow-[0_0_8px_rgba(0,0,0,0.5)] ${isScrolling ? 'opacity-70 scale-x-100' : 'opacity-0 scale-x-50'}`}
          style={{ 
            top: `${scrollProgress * 100}%`,
            marginTop: scrollProgress > 0.5 ? '-48px' : '0px'
          }}
        />
      </div>
      

      {/* ── Scrollable List ── */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto no-scrollbar relative"
      >
        {groups.map((group) => (
          <div key={group.dateLabel}>
            <div className="table-header-condensed">
              <span className="table-text-header">{group.dateLabel}</span>
            </div>
            
            <div className="px-0">
              {group.items.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  isSelected={tx.id === selectedId}
                  onSelect={onSelect}
                  onCategoryChange={onCategoryChange}
                />
              ))}
            </div>
          </div>
        ))}
        <div className="h-32" />
      </div>

      {/* ── Bottom Section: Floating Toolbar & Summary ── */}
      <div className="flex-shrink-0 relative">
         {/* Floating Toolbar */}
         {selectedId && (
            <div className="absolute left-1/2 -translate-x-1/2 -top-14 z-50">
               <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#0a1425] border border-[#1e293b] shadow-[0_16px_32px_rgba(0,0,0,0.6)] animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="flex items-center gap-2 pr-2.5 border-r border-white/5">
                     <div className="w-4 h-4 rounded bg-[#5b96f1] flex items-center justify-center">
                        <span className="material-symbols-outlined text-[12px] text-white font-bold">check</span>
                     </div>
                     <span className="text-[11px] font-bold text-white whitespace-nowrap">1 selected</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                     <BulkAction icon="pie_chart" label="Category" />
                     <BulkAction icon="sell" label="Tag" />
                     <BulkAction icon="flag" label="Goal" />
                     <button className="w-8 h-8 rounded-lg bg-white/[0.03] border border-white/5 flex items-center justify-center text-[#486e9e] hover:text-white transition-colors">
                        <span className="material-symbols-outlined text-[16px]">more_horiz</span>
                     </button>
                  </div>
               </div>
            </div>
         )}

         {/* Stats Summary Area */}
         <div className="flex items-center justify-around px-8 py-4 bg-[#010810]/80 backdrop-blur-xl border-t border-white/[0.03] shadow-[0_-20px_40px_rgba(0,0,0,0.7)]">
            <Stat label="Total Income" value="$8,171" color="text-[#22c55e]" />
            <div className="w-px h-6 bg-white/[0.03]" />
            <Stat label="Total Spent" value="$5,636" color="text-white" />
            <div className="w-px h-6 bg-white/[0.03]" />
            <Stat label="Over Budget" value="$3,394" color="text-[#ef4444]" />
         </div>
      </div>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function BulkAction({ icon, label }: { icon: string; label: string }) {
  return (
    <button className="flex items-center gap-2 px-3 h-8 rounded-lg bg-white/[0.03] border border-white/5 text-[11px] font-bold text-white hover:bg-white/[0.06] transition-all">
      <span className="material-symbols-outlined text-[16px] text-[#486e9e]">{icon}</span>
      {label}
    </button>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className={`text-[24px] font-extrabold tabular-nums tracking-tighter ${color}`}>
        {value}
      </div>
      <div className="text-[9px] font-extrabold text-[#486e9e] uppercase tracking-[2px]">
        {label}
      </div>
    </div>
  );
}

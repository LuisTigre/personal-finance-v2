import { useState } from 'react';
import type { TransactionGroup } from '../data/transactions';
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

  return (
    <div className="flex flex-col w-full h-full overflow-hidden bg-[#010810]/50">
      
      {/* ── Header: Search & Filters ── */}
      <div className="flex-shrink-0 px-6 pt-6 pb-2 border-b border-white/[0.03]">
        <div className="flex items-center justify-between mb-6">
           <h2 className="text-[20px] font-extrabold text-white">Transactions</h2>
           <div className="flex items-center gap-2">
              <button className="p-2 rounded-lg bg-white/[0.03] border border-white/5 text-[#486e9e] hover:text-white transition-colors">
                 <span className="material-symbols-outlined text-[18px]">tune</span>
              </button>
              <button className="p-2 rounded-lg bg-white/[0.03] border border-white/5 text-[#486e9e] hover:text-white transition-colors">
                 <span className="material-symbols-outlined text-[18px]">download</span>
              </button>
           </div>
        </div>

        <div className="flex items-center gap-4 mb-4">
           <div className="flex-1 h-10 rounded-xl bg-white/[0.03] border border-white/5 flex items-center px-4 gap-3 focus-within:border-[#5b96f1] transition-all group shadow-inner">
              <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-focus-within:text-[#5b96f1]">search</span>
              <input 
                type="text" 
                placeholder="Search description..." 
                className="bg-transparent border-none p-0 flex-1 text-[13px] font-bold text-white placeholder-[#2d3b4f] focus:ring-0"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
           </div>
           
           <div className="flex items-center p-1 rounded-xl bg-white/[0.02] border border-white/[0.03]">
              {['All', 'Unreviewed', 'Income'].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f as any)}
                  className={`px-4 h-8 rounded-lg text-[11px] font-extrabold uppercase tracking-[1px] transition-all ${filter === f ? 'bg-[#5b96f1] text-white shadow-lg shadow-[#5b96f1]/20' : 'text-[#486e9e] hover:text-white'}`}
                >
                  {f}
                </button>
              ))}
           </div>
        </div>
      </div>

      {/* ── Scrollable List ── */}
      <div className="flex-1 overflow-y-auto no-scrollbar relative">
        {groups.map((group) => (
          <div key={group.dateLabel}>
            <div className="sticky top-0 z-10 bg-[#010810]/90 backdrop-blur-md px-6 py-4">
              <span className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[2px]">{group.dateLabel}</span>
            </div>
            
            <div className="px-3">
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
            <div className="absolute left-1/2 -translate-x-1/2 -top-16 z-50">
               <div className="flex items-center gap-3 px-6 py-3 rounded-2xl bg-[#0a1425] border border-[#1e293b] shadow-[0_24px_48px_rgba(0,0,0,0.8)] animate-in fade-in slide-in-from-bottom-4 duration-300">
                  <div className="flex items-center gap-2 pr-4 border-r border-[#1e293b]">
                     <div className="w-5 h-5 rounded-md bg-[#5b96f1] flex items-center justify-center">
                        <span className="material-symbols-outlined text-[14px] text-white font-bold">check</span>
                     </div>
                     <span className="text-[13px] font-bold text-white">1 selected</span>
                  </div>
                  <div className="flex items-center gap-2">
                     <BulkAction icon="pie_chart" label="Categorize" />
                     <BulkAction icon="sell" label="Tag" />
                     <BulkAction icon="delete" label="Exclude" />
                     <button className="w-10 h-10 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-center text-[#486e9e] hover:text-white transition-colors">
                        <span className="material-symbols-outlined text-[20px]">more_horiz</span>
                     </button>
                  </div>
               </div>
            </div>
         )}

         {/* Stats Summary Area */}
         <div className="flex items-center justify-around px-8 py-8 bg-[#010810] border-t border-white/[0.03] shadow-[0_-12px_24px_rgba(0,0,0,0.5)]">
            <Stat label="Total Income" value="$8,171" color="text-[#22c55e]" />
            <div className="w-px h-8 bg-white/[0.03]" />
            <Stat label="Total Spent" value="$5,636" color="text-white" />
            <div className="w-px h-8 bg-white/[0.03]" />
            <Stat label="Over Budget" value="$3,394" color="text-[#ef4444]" />
         </div>
      </div>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function BulkAction({ icon, label }: { icon: string; label: string }) {
  return (
    <button className="flex items-center gap-2.5 px-4 h-10 rounded-xl bg-white/[0.03] border border-white/5 text-[13px] font-bold text-white hover:bg-white/[0.06] transition-all">
      <span className="material-symbols-outlined text-[18px] text-[#486e9e]">{icon}</span>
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

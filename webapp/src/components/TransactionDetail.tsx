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

function fmt(num: number) {
  return new Intl.NumberFormat('en-US', { 
    style: 'currency', 
    currency: 'USD', 
    maximumFractionDigits: (num % 1 === 0 ? 0 : 2) 
  }).format(num);
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function TransactionDetail({ transaction }: Props) {
  const [note, setNote] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [addingTag, setAddingTag] = useState(false);

  if (!transaction) {
    return (
      <div className="w-full h-full flex items-center justify-center text-[#486e9e] font-manrope">
        <div className="text-center opacity-40">
          <span className="material-symbols-outlined text-[64px] block mb-4">analytics</span>
          <p className="text-[14px] font-bold tracking-tight uppercase tracking-[1px]">Select a transaction to deep-dive</p>
        </div>
      </div>
    );
  }

  const similar = SIMILAR[transaction.merchant] ?? [];

  return (
    <div className="w-full h-full flex flex-col overflow-y-auto no-scrollbar font-manrope">
      
      {/* ── Header Area ── */}
      <div className="px-10 pt-10 pb-12 flex flex-col gap-10">
         <div className="flex justify-between items-start">
            <div className="flex items-center gap-6">
               <div className="w-16 h-16 rounded-2xl bg-[#0a1425] border border-white/10 flex items-center justify-center text-[24px] font-extrabold text-[#5b96f1] shadow-2xl">
                  {transaction.merchant.charAt(0)}
               </div>
               <div>
                  <h2 className="text-[32px] font-extrabold text-white tracking-tighter leading-none mb-3">{transaction.merchant}</h2>
                  <div className="flex items-center gap-2">
                     <span className="text-[12px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">{transaction.date}</span>
                     <span className="w-1 h-1 rounded-full bg-white/10" />
                     <span className="px-2 py-0.5 rounded-md bg-white/[0.03] border border-white/5 text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[0.5px]">Verified</span>
                  </div>
               </div>
            </div>
            
            <div className="text-right">
               <div className={`text-[38px] font-extrabold tracking-tighter leading-none mb-2 ${transaction.income ? 'text-[#22c55e]' : 'text-white'}`}>
                  {transaction.income ? '+' : ''}{transaction.amount}
               </div>
               <p className="text-[13px] font-bold text-[#8a94a6]">Processed on SoFi Checking</p>
            </div>
         </div>

         <div className="h-px bg-white/[0.03]" />

         {/* ── Metadata Grid ── */}
         <section className="grid grid-cols-3 gap-8">
            <MetaItem label="Category" icon="pie_chart">
               {transaction.category ? (
                  <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] font-extrabold uppercase tracking-[0.5px] ${transaction.categoryClass} border border-white/5`}>
                     <span>{transaction.categoryEmoji}</span> {transaction.category}
                  </div>
               ) : (
                  <span className="text-[13px] font-bold text-[#486e9e]">Uncategorized</span>
               )}
            </MetaItem>
            
            <MetaItem label="Account" icon="account_balance">
               <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/5 text-[11px] font-extrabold uppercase tracking-[0.5px] text-white">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#5b96f1]" /> {transaction.account || 'Checking'}
               </div>
            </MetaItem>

            <MetaItem label="Goal" icon="flag">
               <button className="w-10 h-10 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-center text-[#486e9e] hover:text-white transition-all">
                  <span className="material-symbols-outlined text-[18px]">add</span>
               </button>
            </MetaItem>
         </section>

         <div className="h-px bg-white/[0.03]" />

         {/* ── Note & Tags ── */}
         <div className="flex gap-10">
            <div className="flex-1">
               <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[2px] mb-4 block">Note</label>
               <textarea 
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add details about this purchase..."
                  className="w-full h-24 bg-[#0a1425]/50 border border-white/5 rounded-2xl p-4 text-[14px] font-bold text-white placeholder-white/10 focus:outline-none focus:border-[#5b96f1] transition-all resize-none"
               />
            </div>
            <div className="w-64">
               <label className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[2px] mb-4 block">Tags</label>
               <div className="flex flex-wrap gap-2">
                  {tags.map(t => (
                     <span key={t} className="px-3 py-1 rounded-lg bg-[#5b96f1]/10 border border-[#5b96f1]/20 text-[11px] font-extrabold text-[#5b96f1] uppercase">{t}</span>
                  ))}
                  <button onClick={() => setAddingTag(true)} className="w-8 h-8 rounded-lg bg-white/[0.03] border border-white/5 flex items-center justify-center text-[#486e9e] hover:text-white transition-all">
                     <span className="material-symbols-outlined text-[16px]">sell</span>
                  </button>
               </div>
            </div>
         </div>

         <div className="h-px bg-white/[0.03]" />

         {/* ── Detailed History ── */}
         <section className="pb-10">
            <div className="flex items-center justify-between mb-8">
               <h3 className="text-[18px] font-extrabold text-white">Merchant History</h3>
               <button className="text-[13px] font-bold text-[#5b96f1] hover:text-white transition-colors">See all history</button>
            </div>
            
            <div className="space-y-8">
               {similar.map(group => (
                  <div key={group.month}>
                     <div className="flex items-center justify-between mb-4 border-b border-white/[0.03] pb-2">
                        <span className="text-[12px] font-extrabold text-white uppercase tracking-[1px]">{group.month}</span>
                        <span className="text-[11px] font-extrabold text-[#486e9e]">{group.total} total</span>
                     </div>
                     <div className="space-y-2">
                        {group.items.map((item, i) => (
                           <div key={i} className="flex items-center justify-between px-4 py-3 rounded-xl hover:bg-white/[0.03] transition-all cursor-pointer group">
                              <div className="flex items-center gap-4">
                                 <div className="w-1.5 h-1.5 rounded-full bg-white/10 group-hover:bg-[#5b96f1] transition-all" />
                                 <div>
                                    <p className="text-[14px] font-bold text-white">{item.day}</p>
                                    <p className="text-[12px] font-bold text-[#486e9e]">{item.account || 'Checking'}</p>
                                 </div>
                              </div>
                              <span className="text-[14px] font-extrabold text-white tabular-nums">{item.amount}</span>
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

function MetaItem({ label, icon, children }: { label: string; icon: string; children: React.ReactNode }) {
   return (
      <div className="space-y-3">
         <div className="flex items-center gap-1.5 opacity-40">
            <span className="material-symbols-outlined text-[16px]">{icon}</span>
            <span className="text-[10px] font-extrabold uppercase tracking-[1.5px]">{label}</span>
         </div>
         <div className="flex items-center">
            {children}
         </div>
      </div>
   );
}

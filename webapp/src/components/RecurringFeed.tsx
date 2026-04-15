import { RECURRING_ITEMS, type RecurringItem } from '../data/recurrings';
import RecurringSummaryCard from './RecurringSummaryCard';

interface RecurringFeedProps {
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export default function RecurringFeed({ selectedId, onSelect }: RecurringFeedProps) {
  // In a real app, we'd group these by month/frequency
  const fmt = (num: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#010810] border-r border-white/[0.05]">
      <div className="flex-1 overflow-y-auto no-scrollbar">
        <div className="p-8 space-y-12">
          
          {/* Summary Section */}
          <RecurringSummaryCard leftToPay={356} paidSoFar={177} />

          {/* This Month List */}
          <div className="space-y-6">
            <div className="flex items-center gap-2 group cursor-pointer w-fit">
              <span className="material-symbols-outlined text-[18px] text-[#4e617d] transition-transform duration-200 group-hover:text-white">expand_more</span>
              <h5 className="text-[11px] font-extrabold text-[#4e617d] uppercase tracking-[1.5px] group-hover:text-white transition-colors">This month</h5>
            </div>

            <div className="space-y-0.5 relative">
              {RECURRING_ITEMS.map((item) => (
                <div 
                  key={item.id}
                  onClick={() => onSelect(item.id)}
                  className={`flex items-center justify-between p-4 rounded-xl transition-all cursor-pointer group relative
                    ${selectedId === item.id ? 'bg-white/[0.04] shadow-lg' : 'hover:bg-white/[0.02]'}
                  `}
                >
                  {/* Selection indicator */}
                  {selectedId === item.id && (
                    <div className="absolute left-0 top-1/4 bottom-1/4 w-[2px] bg-[#5b96f1] rounded-full" />
                  )}

                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="w-10 text-[13px] font-bold text-[#4e617d] whitespace-nowrap">{item.date}</div>
                    
                    <div className="w-10 h-10 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-center text-[20px] shadow-sm transform transition-transform group-hover:scale-105">
                      {item.icon}
                    </div>

                    <div className="flex flex-col min-w-0">
                      <span className="text-[14px] font-bold text-white tracking-tight truncate group-hover:text-[#5b96f1] transition-colors">
                        {item.merchant}
                      </span>
                      <span className="text-[11px] font-bold text-[#4e617d] uppercase tracking-[0.5px]">
                        {item.frequency}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-[1px] uppercase flex items-center gap-1.5 ${item.categoryClass} border border-white/5`}>
                      <span>{item.categoryEmoji}</span>
                      {item.category}
                    </div>
                    
                    <div className="w-24 text-right flex flex-col items-end">
                      <div className="flex items-center gap-2">
                         <span className="text-[14px] font-bold text-white tabular-nums">{fmt(item.amount)}</span>
                         {item.isPaid && (
                           <span className="material-symbols-outlined text-[16px] text-[#22c55e] animate-in fade-in zoom-in">check_circle</span>
                         )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

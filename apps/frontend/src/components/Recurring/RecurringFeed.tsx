import { RECURRING_ITEMS, type RecurringItem } from '../../data/recurrings';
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
          <div className="space-y-1">
            <div className="table-header-condensed bg-transparent px-0 border-none sticky-none">
              <span className="table-text-header group-hover:text-white transition-colors">This month</span>
            </div>

            <div className="space-y-0.5 relative">
              {RECURRING_ITEMS.map((item) => (
                <div 
                  key={item.id}
                  onClick={() => onSelect(item.id)}
                  className={`table-row-condensed border-none ${selectedId === item.id ? 'is-selected' : ''}`}
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="w-8 text-[11px] font-bold text-[#4e617d] whitespace-nowrap">{item.date}</div>
                    
                    <div className="w-8 h-8 rounded-lg bg-white/[0.03] border border-white/5 flex items-center justify-center text-[16px] shadow-sm transform transition-transform group-hover:scale-105 shrink-0">
                      {item.icon}
                    </div>

                    <div className="flex flex-col min-w-0 ml-1">
                      <span className="table-text-primary">
                        {item.merchant}
                      </span>
                      <span className="table-text-secondary !text-[9px] uppercase tracking-[0.5px]">
                        {item.frequency}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className={`table-tag-condensed ${item.categoryClass} !px-2 !py-0.5 !text-[8px]`}>
                      <span>{item.categoryEmoji}</span>
                      {item.category}
                    </div>
                    
                    <div className="w-20 text-right flex flex-col items-end">
                      <div className="flex items-center gap-2">
                         <span className="table-text-amount !font-bold !text-[13px]">{fmt(item.amount)}</span>
                         {item.isPaid && (
                           <span className="material-symbols-outlined text-[14px] text-[#22c55e] animate-in fade-in zoom-in">check_circle</span>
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

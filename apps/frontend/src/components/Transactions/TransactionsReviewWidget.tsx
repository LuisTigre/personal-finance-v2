import WebLogo from '../WebLogo';

interface ReviewTransaction {
  id: string;
  merchant: string;
  merchantAcronym?: string;
  merchantLogoUrl?: string;
  category: string;
  categoryEmoji?: string;
  categoryClass?: string;
  amount: string;
}

interface TransactionsReviewWidgetProps {
  items: ReviewTransaction[];
  dateLabel?: string;
  loading?: boolean;
}

function prettyDateLabel(label?: string): string {
  if (!label) return 'Recent';
  return label.charAt(0) + label.slice(1).toLowerCase();
}

export default function TransactionsReviewWidget({ items, dateLabel, loading = false }: TransactionsReviewWidgetProps) {

  return (
    <div className="flex flex-col gap-1.5 font-manrope">
      <div className="text-[10px] font-extrabold text-[#486e9e] opacity-70 uppercase tracking-[2px] mb-4">
        {prettyDateLabel(dateLabel)}
      </div>

      <div className="flex flex-col gap-1">
        {loading && (
          <div className="px-5 py-8 text-[12px] font-semibold text-[#8a94a6]">Loading transactions...</div>
        )}

        {!loading && items.length === 0 && (
          <div className="px-5 py-8 text-[12px] font-semibold text-[#8a94a6]">No transactions to review.</div>
        )}

        {!loading && items.map((item, index) => (
          <div 
            key={`${item.id}-row`} 
            className="group flex items-center px-5 py-4 rounded-2xl bg-white/[0.02] border border-transparent hover:bg-white/[0.04] hover:border-white/5 transition-all cursor-pointer"
          >
            <div className="flex-1 flex items-center min-w-0 pr-4">
              <div className="w-9 h-9 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-center mr-4 overflow-hidden text-[14px] font-bold text-white/50 group-hover:text-white transition-all">
                <WebLogo src={item.merchantLogoUrl} fallback={item.merchantAcronym?.trim().slice(0, 5) || item.merchant.charAt(0)} />
              </div>
              <span className="text-[15px] font-bold text-white truncate">{item.merchant}</span>
            </div>
            
            <div className="flex items-center gap-6">
              <div className="w-36 flex justify-end">
                <div 
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-[0.5px] border border-white/5 animate-in fade-in slide-in-from-right-4 duration-500 shadow-sm ${item.categoryClass || 'bg-white/5 text-[#486e9e]'} truncate max-w-full`}
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <span className="text-[12px]">{item.categoryEmoji || '🏷️'}</span>
                  <span className="truncate">{item.category || 'UNCATEGORIZED'}</span>
                </div>
              </div>
              <span className="text-[16px] font-extrabold text-white tabular-nums w-24 text-right">{item.amount}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

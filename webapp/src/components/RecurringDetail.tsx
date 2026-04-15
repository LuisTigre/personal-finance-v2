import type { RecurringDetailData } from '../data/recurrings';
import RecurringLineChart from './RecurringLineChart';

interface RecurringDetailProps {
  data: RecurringDetailData | null;
}

export default function RecurringDetail({ data }: RecurringDetailProps) {
  if (!data) return (
    <div className="flex-1 flex items-center justify-center text-[#4e617d] font-bold uppercase tracking-widest animate-pulse">
      Select a recurring item to view details
    </div>
  );

  const fmt = (num: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);

  return (
    <div className="flex-1 flex flex-col h-full overflow-y-auto no-scrollbar bg-[#020914]/30">
      
      {/* Top Section */}
      <div className="p-12 space-y-12">
        
        {/* Header Summary Cards */}
        <div className="flex justify-between items-start">
          <div className="space-y-6 flex-1">
             <div className="flex items-center gap-2">
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-[1px] uppercase ${data.categoryClass} border border-white/5`}>
                  {data.categoryEmoji} {data.category}
                </span>
             </div>
             
             <div className="flex items-center gap-6">
                <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-center text-[36px] shadow-lg">
                  {data.icon}
                </div>
                <h2 className="text-[42px] font-extrabold text-white tracking-tighter leading-none">{data.merchant}</h2>
             </div>
          </div>

          <div className="text-right space-y-1">
             <p className="text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Next payment</p>
             <h3 className="text-[36px] font-extrabold text-white tracking-tighter tabular-nums">{fmt(data.amount)}</h3>
             <p className="text-[14px] font-bold text-[#8a94a6]">around {data.nextPaymentDate}</p>
          </div>
        </div>

        {/* Rules Section */}
        <div className="space-y-4">
           <h5 className="text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[2px]">Rules</h5>
           <div className="flex flex-wrap gap-2">
              <RuleChip label="Named" value={data.merchant} />
              <RuleChip label="from" value={`${fmt(data.rules.minAmount)} to ${fmt(data.rules.maxAmount)}`} />
              <RuleChip label="every" value={`${data.rules.frequencyWeeks} weeks`} />
           </div>
        </div>

        {/* Chart Section */}
        <div className="pt-6 relative">
          <RecurringLineChart data={data.history} />
          {/* Subtle glow behind chart */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-1/2 bg-[#ef4444]/5 blur-[80px] -z-10" />
        </div>

        {/* Metrics Grid */}
        <div className="pt-6">
           {/* Key Metrics */}
           <div className="max-w-2xl space-y-8">
              <div className="flex items-center gap-2">
                <h5 className="text-[14px] font-bold text-white tracking-tight">Key metrics</h5>
                <span className="material-symbols-outlined text-[18px] text-[#4e617d] cursor-help">help</span>
              </div>
              
              <div className="w-full space-y-6">
                {/* Table Header */}
                <div className="flex justify-between items-center text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1px] pr-2">
                  <div className="w-20 text-[#486e9e]">Year</div>
                  <div className="flex-1 text-right">Spent per year</div>
                  <div className="flex-1 text-right">Avg transaction</div>
                </div>

                {/* Table Body */}
                <div className="space-y-5">
                  {data.metrics.map(m => (
                    <div key={m.year} className="flex justify-between items-center group">
                      <div className="w-20 text-[14px] font-bold text-[#5b96f1] group-hover:text-white transition-colors">
                        {m.year}
                      </div>
                      <div className="flex-1 text-right text-[14px] font-bold text-white tabular-nums">
                        {fmt(m.spentPerYear)}
                      </div>
                      <div className="flex-1 text-right text-[14px] font-bold text-white tabular-nums">
                        {fmt(m.avgTransaction)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
           </div>
        </div>

        {/* Historical Transactions List */}
        <div className="space-y-6 pt-6 pb-12">
           <div className="flex items-center justify-between">
              <h5 className="text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[2px]">Transactions</h5>
              <button className="text-[11px] font-extrabold text-[#5b96f1] uppercase tracking-[1px] px-2 py-1 rounded hover:bg-[#5b96f1]/10 transition-all">Add</button>
           </div>
           
           <div className="space-y-0.5">
              {data.recentTransactions.map(tx => (
                <div key={tx.id} className="flex items-center justify-between p-4 rounded-xl hover:bg-white/[0.02] transition-all group">
                   <div className="flex items-center gap-4 flex-1">
                      <div className="w-12 text-[13px] font-bold text-[#4e617d] uppercase">{tx.date}</div>
                      <div className="w-8 h-8 rounded-lg bg-white/[0.03] flex items-center justify-center text-[16px]">
                        {tx.icon}
                      </div>
                      <span className="text-[14px] font-bold text-white group-hover:text-[#5b96f1] transition-colors">{tx.merchant}</span>
                   </div>
                   <div className="flex items-center gap-6">
                      <div className="px-2.5 py-0.5 rounded-full bg-white/[0.03] border border-white/5 text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[0.5px]">
                        {tx.categoryEmoji} {tx.category}
                      </div>
                      <div className="w-24 text-right flex items-center justify-end gap-3">
                        <span className="text-[14px] font-bold text-white tabular-nums">{fmt(tx.amount)}</span>
                        <button className="text-[#4e617d] hover:text-red-400 transition-colors">
                          <span className="material-symbols-outlined text-[18px]">close</span>
                        </button>
                      </div>
                   </div>
                </div>
              ))}
           </div>
        </div>

      </div>
    </div>
  );
}

function RuleChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-2 rounded-xl bg-white/[0.03] border border-white/5 flex items-center gap-2 hover:bg-white/[0.05] transition-all cursor-default">
      <span className="text-[12px] font-medium text-[#4e617d]">{label}</span>
      <span className="text-[12px] font-bold text-white">{value}</span>
    </div>
  );
}

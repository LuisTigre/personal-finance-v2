import type { Transaction } from '../data/transactions';

interface HistoryRowProps {
  tx: Transaction;
  isSelected?: boolean;
}

export default function CategoryHistoryRow({ tx, isSelected = false }: HistoryRowProps) {
  return (
    <div
      className={`
        group flex items-center px-6 py-3.5 rounded-2xl mb-1 cursor-pointer transition-all duration-300 relative border-l-4
        ${isSelected 
          ? 'bg-[#162442] border-[#5b96f1] shadow-[0_4px_12px_rgba(0,0,0,0.3)] translate-x-1' 
          : 'hover:bg-white/[0.025] hover:translate-x-0.5 border-transparent'
        }
      `}
    >
      {/* ── Date Column (Left) ── */}
      <div className="w-24 shrink-0 text-[14px] font-bold text-[#486e9e] transition-colors group-hover:text-white/60">
        {tx.date}
      </div>

      {/* ── Merchant Info (Center) ── */}
      <div className="flex-1 min-w-0 mr-4">
        <p className="text-[14px] font-bold truncate transition-colors text-white/90 group-hover:text-white">
          {tx.merchant}
        </p>
      </div>

      {/* ── Amount Area (Right) ── */}
      <div className={`text-[15px] font-extrabold text-right tabular-nums w-24 shrink-0 transition-all ${tx.income ? 'text-[#22c55e]' : 'text-white'}`}>
        {tx.income ? '+' : ''}{tx.amount}
      </div>
    </div>
  );
}

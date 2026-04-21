import type { Transaction } from '../../data/transactions';

interface HistoryRowProps {
  tx: Transaction;
  isSelected?: boolean;
}

export default function CategoryHistoryRow({ tx, isSelected = false }: HistoryRowProps) {
  return (
    <div
      className={`
        group flex items-center px-4 py-1 rounded-lg mb-0.5 cursor-pointer transition-all duration-300 relative border-l-2
        ${isSelected 
          ? 'bg-[#162442]/80 border-[#5b96f1] shadow-[0_4px_8px_rgba(0,0,0,0.2)]' 
          : 'hover:bg-white/[0.02] border-transparent'
        }
      `}
    >
      {/* ── Date Column (Left) ── */}
      <div className="w-20 shrink-0 text-[11px] font-bold text-[#486e9e]/60 transition-colors group-hover:text-white/60">
        {tx.date}
      </div>

      {/* ── Merchant Info (Center) ── */}
      <div className="flex-1 min-w-0 mr-4">
        <p className="text-[12px] font-bold truncate transition-colors text-white/80 group-hover:text-white">
          {tx.merchant}
        </p>
      </div>

      {/* ── Amount Area (Right) ── */}
      <div className={`text-[12px] font-extrabold text-right tabular-nums w-24 shrink-0 transition-all ${tx.income ? 'text-[#22c55e]' : 'text-white/90'}`}>
        {tx.income ? '+' : ''}{tx.amount}
      </div>
    </div>
  );
}

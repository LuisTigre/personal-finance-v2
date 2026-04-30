import { formatMoney } from '../../lib/currency';

interface RecurringSummaryCardProps {
  currencyCode: string;
  leftToPay: number;
  paidSoFar: number;
}

export default function RecurringSummaryCard({ currencyCode, leftToPay, paidSoFar }: RecurringSummaryCardProps) {
  const total = leftToPay + paidSoFar;
  const paidPct = total === 0 ? 0 : (paidSoFar / total) * 100;
  
  // Donut chart constants
  const size = 80;
  const strokeWidth = 8;
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (paidPct / 100) * circumference;

  const fmt = (num: number) => formatMoney(num, currencyCode, { minimumFractionDigits: 0, maximumFractionDigits: 2 });

  return (
    <div className="bg-[#080b14]/50 border border-white/5 rounded-2xl p-8 flex items-center justify-between shadow-2xl relative overflow-hidden group">
      {/* Subtle background glow */}
      <div className="absolute -right-4 -top-4 w-32 h-32 bg-[#5b96f1]/5 blur-[60px] rounded-full" />
      
      <div className="space-y-1 relative z-10">
        <h4 className="app-text-title !text-[28px]">{fmt(leftToPay)}</h4>
        <p className="app-text-label">left to pay</p>
      </div>

      <div className="relative flex items-center justify-center">
        <svg width={size} height={size} className="rotate-[-90deg]">
          {/* Background circle */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="transparent"
            stroke="rgba(255,255,255,0.05)"
            strokeWidth={strokeWidth}
          />
          {/* Progress circle */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="transparent"
            stroke="#5b96f1"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        {/* Shadow effect inside donut */}
        <div className="absolute w-12 h-12 rounded-full bg-[#0d1b32]/50 blur-md pointer-events-none" />
      </div>

      <div className="text-right space-y-1 relative z-10">
        <h4 className="app-text-title !text-[28px]">{fmt(paidSoFar)}</h4>
        <p className="app-text-label">paid so far</p>
      </div>
    </div>
  );
}

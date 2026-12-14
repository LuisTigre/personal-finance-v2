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
  const size = 64;
  const strokeWidth = 7;
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (paidPct / 100) * circumference;

  const fmt = (num: number) => formatMoney(num, currencyCode, { 
    minimumFractionDigits: 0, 
    maximumFractionDigits: 0 
  });

  return (
    <div className="relative overflow-hidden bg-[#0a101d] border border-[#1e293b] rounded-2xl p-5 md:p-6 font-manrope group">
      {/* Decorative background glow */}
      <div className="absolute -right-10 -top-10 w-48 h-48 bg-[#5b96f1]/5 blur-[80px] rounded-full transition-all duration-700 pointer-events-none" />
      
      <div className="flex items-center justify-between relative z-10">
        
        {/* Left Stats */}
        <div>
          <p className="text-xl font-bold text-[#5b96f1] tabular-nums">
            {fmt(leftToPay)}
          </p>
          <p className="app-text-label !text-[#4e617d] mt-0.5 uppercase tracking-widest text-[10px]">due this month</p>
        </div>

        {/* Center Donut */}
        <div className="relative flex items-center justify-center shrink-0 w-16 h-16">
          <svg width={size} height={size} className="rotate-[-90deg]">
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="transparent"
              stroke="#1e293b"
              strokeWidth={strokeWidth}
            />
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
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[10px] font-bold text-white">{Math.round(paidPct)}%</span>
            <span className="text-[7px] font-extrabold text-[#4e617d] uppercase tracking-wider">paid</span>
          </div>
        </div>

        {/* Right Stats */}
        <div className="text-right">
          <p className="text-xl font-bold text-white tabular-nums">
            {fmt(paidSoFar)}
          </p>
          <p className="app-text-label !text-[#4e617d] mt-0.5 uppercase tracking-widest text-[10px]">paid this month</p>
        </div>

      </div>
    </div>
  );
}

import { useState } from 'react';
import type { HistoryEntry } from '../../data/recurrings';
import { useCurrency } from '../../hooks/useCurrency';

interface RecurringLineChartProps {
  data: HistoryEntry[];
}

export default function RecurringLineChart({ data }: RecurringLineChartProps) {
  const { fmt } = useCurrency();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // SVG Dimensions
  const width = 800;
  const height = 120;
  const padding = 40;
  const chartWidth = width - (padding * 2);
  const chartHeight = height - (padding * 2);

  const maxAmount = Math.max(...data.map(d => d.amount));
  const minAmount = Math.min(...data.map(d => d.amount));
  const range = maxAmount - minAmount || 1;

  // Scale functions
  const getX = (i: number) => padding + (i / (data.length - 1)) * chartWidth;
  const getY = (amount: number) => {
    // We want some "margin" above and below
    const scaled = ((amount - minAmount) / range) * chartHeight;
    return height - padding - scaled;
  };

  // Build path
  const pathD = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.amount)}`).join(' ');

  return (
    <div className="relative w-full h-40 group select-none">
      <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="overflow-visible">
        {/* Baseline grid */}
        <line 
          x1={padding} 
          y1={height - padding + 10} 
          x2={width - padding} 
          y2={height - padding + 10} 
          stroke="rgba(255,255,255,0.05)" 
          strokeWidth="1" 
        />

        {/* The Area under the line (Gradient) */}
        <defs>
          <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5b96f1" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#5b96f1" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d={`${pathD} L ${getX(data.length - 1)} ${height - padding} L ${getX(0)} ${height - padding} Z`}
          fill="url(#chartGradient)"
        />

        {/* The Line */}
        <path
          d={pathD}
          fill="none"
          stroke="#5b96f1"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="drop-shadow-[0_0_8px_rgba(91,150,241,0.35)]"
        />

        {/* Nodes and Hover zones */}
        {data.map((d, i) => (
          <g key={i} className="cursor-pointer" onMouseEnter={() => setHoveredIndex(i)} onMouseLeave={() => setHoveredIndex(null)}>
            {/* Invisible hover area */}
            <rect
              x={getX(i) - 20}
              y={0}
              width={40}
              height={height}
              fill="transparent"
            />
            
            {/* Node */}
            <circle
              cx={getX(i)}
              cy={getY(d.amount)}
              r={hoveredIndex === i ? 5 : 3.5}
              fill={hoveredIndex === i ? "#5b96f1" : "#010810"}
              stroke="#5b96f1"
              strokeWidth="2"
              className="transition-all duration-200"
            />

            {/* Tooltip on hover */}
            {hoveredIndex === i && (
              <foreignObject x={getX(i) - 40} y={getY(d.amount) - 45} width="80" height="40" className="overflow-visible">
                <div className="bg-dark-neutral-surface border border-dark-neutral-border rounded-lg py-1 px-2 text-center shadow-2xl animate-in fade-in zoom-in-95 duration-200">
                  <div className="text-[10px] font-bold text-white tabular-nums">{fmt(d.amount)}</div>
                  <div className="text-[8px] font-extrabold text-[#486e9e] uppercase">{d.month}</div>
                </div>
              </foreignObject>
            )}

            {/* X-Axis labels */}
            <text
              x={getX(i)}
              y={height - 10}
              textAnchor="middle"
              className="text-[9px] font-black fill-[#486e9e] uppercase tracking-wider"
            >
              {d.month}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

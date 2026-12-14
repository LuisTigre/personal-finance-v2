/**
 * Assets and debt over the chosen range, drawn from the day-by-day balances in
 * lib/balanceHistory (today's real balances, with later transactions undone).
 *
 * - Both lines share one scale starting at zero, so their heights compare.
 * - The badge under each total is the change since the first day of the range,
 *   in money (a percentage means nothing when the range starts at zero).
 * - Touching or hovering the chart picks a day: a guide line, a dot on each line,
 *   and the totals above switch to that day's values. Letting go goes back to today.
 */
import { useRef, useState } from 'react';
import type { AccountRange, AccountSummaryData } from '../../types/accounts';
import { formatMoney } from '../../lib/currency';

interface NetWorthChartCardProps {
  data: AccountSummaryData;
  currency: string;
  activeRange: AccountRange;
  onRangeChange: (range: AccountRange) => void;
}

const WIDTH = 400;
const HEIGHT = 120;

function dayLabel(day: string | undefined): string {
  if (!day) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${day}T12:00:00`));
}

export default function NetWorthChartCard({ data, currency, activeRange, onRangeChange }: NetWorthChartCardProps) {
  const ranges: AccountRange[] = ['1W', '1M', '3M', 'YTD', '1Y', 'ALL'];
  const fmt = (num: number) => formatMoney(num, currency, { maximumFractionDigits: 0 });
  const plotRef = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<number | null>(null);

  const count = Math.max(data.days.length, data.assetsSeries.length, 1);
  const assets = data.assetsSeries.length ? data.assetsSeries : [data.assets];
  const debt = data.debtSeries.length ? data.debtSeries : [data.debt];
  // One scale for both lines, from zero to the highest value of either.
  const max = Math.max(1, ...assets, ...debt);
  const xAt = (index: number) => (count > 1 ? (index / (count - 1)) * WIDTH : WIDTH);
  const yAt = (value: number) => HEIGHT - (Math.max(0, value) / max) * HEIGHT;
  const path = (values: number[]) =>
    values.map((value, index) => `${index === 0 ? 'M' : 'L'} ${xAt(index).toFixed(2)} ${yAt(value).toFixed(2)}`).join(' ');

  const last = count - 1;
  const index = picked ?? last;
  const shownAssets = assets[Math.min(index, assets.length - 1)] ?? 0;
  const shownDebt = debt[Math.min(index, debt.length - 1)] ?? 0;
  const assetsDelta = shownAssets - assets[0];
  const debtDelta = shownDebt - debt[0];

  const pick = (clientX: number) => {
    const box = plotRef.current?.getBoundingClientRect();
    if (!box || box.width === 0 || count < 2) return;
    const ratio = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    setPicked(Math.round(ratio * last));
  };

  const badge = (delta: number, goodWhenUp: boolean) => {
    const flat = Math.abs(delta) < 0.5;
    const good = flat || (delta > 0) === goodWhenUp;
    return (
      <div className={`inline-flex items-center gap-1 px-3 py-1 rounded-full app-text-label !font-bold tabular-nums ${flat ? 'bg-white/5 !text-[#8a94a6]' : good ? 'bg-[#22c55e]/10 !text-[#22c55e]' : 'bg-[#ef4444]/10 !text-[#ef4444]'}`}>
        {!flat && <span className="material-symbols-outlined text-[14px]">{delta > 0 ? 'north_east' : 'south_east'}</span>}
        {flat ? 'No change' : `${delta > 0 ? '+' : '−'}${fmt(Math.abs(delta))}`}
      </div>
    );
  };

  const dot = (value: number, color: string) => (
    <span
      className="absolute w-2.5 h-2.5 rounded-full border-[2.5px] bg-[#050b14] -translate-x-1/2 -translate-y-1/2 pointer-events-none"
      style={{ left: `${(xAt(index) / WIDTH) * 100}%`, top: `${(yAt(value) / HEIGHT) * 100}%`, borderColor: color }}
    />
  );

  return (
    <div className="bg-[#050b14] border border-white/[0.05] rounded-2xl px-4 py-6 md:p-6 text-white relative flex flex-col">
      {/* Totals: today, or the day picked on the chart */}
      <div className="flex justify-center gap-12 sm:gap-20 mt-2">
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#5b96f1]" />
            <p className="app-text-label !text-[#a1a1a1]">Assets</p>
          </div>
          <h2 className="app-text-title !text-[20px] mb-2 tabular-nums">{fmt(shownAssets)}</h2>
          {badge(assetsDelta, true)}
        </div>
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ff7e33]" />
            <p className="app-text-label !text-[#a1a1a1]">Debt</p>
          </div>
          <h2 className="app-text-title !text-[20px] mb-2 tabular-nums">{fmt(shownDebt)}</h2>
          {badge(debtDelta, false)}
        </div>
      </div>
      <p className="mt-3 mb-5 text-center text-[11px] text-[#6b7c94] tabular-nums">
        {picked === null
          ? `Today · change since ${dayLabel(data.days[0])}`
          : `${dayLabel(data.days[index])} · change since ${dayLabel(data.days[0])}`}
      </p>

      {/* Chart: one scale for both lines; touch or hover to read a day */}
      <div
        ref={plotRef}
        className="w-full h-32 relative mb-2 select-none cursor-crosshair"
        style={{ touchAction: 'pan-y' }}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons > 0 || picked !== null) pick(e.clientX); }}
        onPointerLeave={() => setPicked(null)}
        onPointerUp={(e) => { if (e.pointerType !== 'mouse') setPicked(null); }}
        onPointerCancel={() => setPicked(null)}
        role="img"
        aria-label={`Assets ${fmt(data.assets)}, debt ${fmt(data.debt)}`}
      >
        <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none">
          <defs>
            <linearGradient id="assetGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5b96f1" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#5b96f1" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Zero line */}
          <line x1="0" y1={HEIGHT} x2={WIDTH} y2={HEIGHT} stroke="rgba(255,255,255,0.08)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <path d={`${path(assets)} L ${xAt(assets.length - 1)} ${HEIGHT} L 0 ${HEIGHT} Z`} fill="url(#assetGrad)" />
          <path d={path(assets)} fill="none" stroke="#5b96f1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <path d={path(debt)} fill="none" stroke="#ff7e33" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {picked !== null && (
            <line x1={xAt(index)} y1="0" x2={xAt(index)} y2={HEIGHT} stroke="rgba(255,255,255,0.25)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          )}
        </svg>
        {dot(shownAssets, '#5b96f1')}
        {dot(shownDebt, '#ff7e33')}
      </div>
      <div className="flex justify-between text-[10px] text-[#4e617d] tabular-nums mb-5">
        <span>{dayLabel(data.days[0])}</span>
        <span>Today</span>
      </div>

      {/* Time Selector */}
      <div className="flex justify-between sm:justify-center sm:gap-3 w-full">
        {ranges.map(range => (
          <button
            key={range}
            onClick={() => onRangeChange(range)}
            className={`app-text-label px-2.5 sm:px-4 py-1.5 rounded-full transition-all text-[11px] sm:text-xs font-bold ${activeRange === range
                ? 'bg-[#1e293b]/80 text-white shadow-lg shadow-[#000]/40'
                : '!text-[#4e617d] hover:!text-white'
              }`}
          >
            {range}
          </button>
        ))}
      </div>
    </div>
  );
}

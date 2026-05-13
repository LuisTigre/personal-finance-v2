import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCurrency } from '../../hooks/useCurrency';
import { formatMoney } from '../../lib/currency';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { listTransactions, type ApiTransactionResponse } from '../../api/transactionService';

export default function NetCashFlowCard() {
  const navigate = useNavigate();
  const { currencyCode, fmt } = useCurrency();
  const { currentEnvironmentId } = useEnvironment();
  const zeroLabel = formatMoney(0, currencyCode, { maximumFractionDigits: 0 });

  const [transactions, setTransactions] = useState<ApiTransactionResponse[]>([]);

  useEffect(() => {
    if (!currentEnvironmentId) {
      setTransactions([]);
      return;
    }

    let isCancelled = false;

    const loadTransactions = async () => {
      try {
        const response = await listTransactions(currentEnvironmentId, { status: 'POSTED' });
        if (!isCancelled) {
          setTransactions(response.items || []);
        }
      } catch (error) {
        console.error('Failed to load net cash flow transactions:', error);
        if (!isCancelled) {
          setTransactions([]);
        }
      }
    };

    void loadTransactions();

    return () => {
      isCancelled = true;
    };
  }, [currentEnvironmentId]);

  const cardData = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const defaultEndDate = now;

    const txWithDate = transactions
      .map((tx) => ({ tx, date: new Date(tx.transactionDate) }))
      .filter(({ date }) => !Number.isNaN(date.getTime()));

    const txCurrentYear = txWithDate.filter(({ date }) => date.getFullYear() === currentYear);

    const latestCurrentYearDate = txCurrentYear.length > 0
      ? new Date(Math.max(...txCurrentYear.map(({ date }) => date.getTime())))
      : defaultEndDate;

    const startDate = new Date(currentYear, 0, 1);
    const endDate = latestCurrentYearDate;

    const previousStartDate = new Date(currentYear - 1, 0, 1);
    const previousEndDate = new Date(currentYear - 1, endDate.getMonth(), endDate.getDate());

    const inRange = (date: Date, from: Date, to: Date) => date >= from && date <= to;

    const netFromTx = (tx: ApiTransactionResponse): number => {
      const amount = Math.abs(Number(tx.amount) || 0);
      if (tx.type === 'INCOME') return amount;
      if (tx.type === 'EXPENSE') return -amount;
      return 0;
    };

    const currentRangeTx = txWithDate.filter(({ date }) => inRange(date, startDate, endDate));
    const previousRangeTx = txWithDate.filter(({ date }) => inRange(date, previousStartDate, previousEndDate));

    const currentNet = currentRangeTx.reduce((sum, { tx }) => sum + netFromTx(tx), 0);
    const previousNet = previousRangeTx.reduce((sum, { tx }) => sum + netFromTx(tx), 0);

    const changePercent = previousNet === 0
      ? (currentNet === 0 ? 0 : 100)
      : ((currentNet - previousNet) / Math.abs(previousNet)) * 100;

    const monthlyNetCurrentYear = Array.from({ length: 12 }, (_, monthIndex) => {
      const monthNet = txCurrentYear
        .filter(({ date }) => date.getMonth() === monthIndex)
        .reduce((sum, { tx }) => sum + netFromTx(tx), 0);
      return monthNet;
    });

    const previousYear = currentYear - 1;
    const monthlyNetPreviousYear = Array.from({ length: 12 }, (_, monthIndex) => {
      return txWithDate
        .filter(({ date }) => date.getFullYear() === previousYear && date.getMonth() === monthIndex)
        .reduce((sum, { tx }) => sum + netFromTx(tx), 0);
    });

    const maxAbs = Math.max(
      1,
      ...monthlyNetCurrentYear.map((n) => Math.abs(n)),
      ...monthlyNetPreviousYear.map((n) => Math.abs(n)),
    );

    const bars = monthlyNetCurrentYear.map((value, index) => {
      const height = Math.max(2, Math.round((Math.abs(value) / maxAbs) * 45));
      return {
        m: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(currentYear, index, 1)),
        h: height,
        pos: value >= 0,
      };
    });

    const benchmarkPoints = monthlyNetPreviousYear.map((value, index) => {
      const x = (index / 11) * 1000;
      const y = 136 - (value / maxAbs) * 62;
      return {
        x: Number(x.toFixed(1)),
        y: Number(y.toFixed(1)),
      };
    });

    const benchmarkPath = benchmarkPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');

    const fmtDate = (date: Date) => {
      const month = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(date);
      return `${month} ${date.getDate()} ${date.getFullYear()}`;
    };

    return {
      currentNet,
      previousNet,
      changePercent,
      isDown: changePercent < 0,
      rangeLabel: `Jan 1 - ${fmtDate(endDate)}`,
      previousRangeLabel: `Jan 1 - ${fmtDate(previousEndDate)}`,
      bars,
      benchmarkPath,
      benchmarkPoints,
    };
  }, [transactions]);

  return (
    <div className="bg-[#050b14] border border-white/[0.05] rounded-2xl p-5 text-white flex flex-col h-full relative overflow-hidden">
      <div className="flex items-center justify-between mb-3 shrink-0">
        <div>
          <p className="app-text-label mb-2 opacity-70">Net income</p>
          <p className="app-text-data !text-[#8a94a6] mb-1 !text-[11px]">{cardData.rangeLabel}</p>
          <h3 className={`app-text-title !text-[28px] font-black ${cardData.currentNet >= 0 ? 'text-[#22c55e]' : 'text-[#ef4444]'}`}>
            {fmt(cardData.currentNet)}
          </h3>
          
          <div className="flex items-center gap-2 mt-3">
            <div className={`flex items-center gap-1 h-6 px-2.5 rounded-md app-text-data !text-[11px] font-bold ${cardData.isDown ? 'bg-[#ef4444]/15 text-[#f87171]' : 'bg-[#22c55e]/15 text-[#4ade80]'}`}>
              <span className="material-symbols-outlined text-[15px]">{cardData.isDown ? 'trending_down' : 'trending_up'}</span>
              {Math.abs(cardData.changePercent).toFixed(2)}%
            </div>
            <span className="app-text-data !text-[#4e617d] !text-[11px]">
              vs <span className="text-[#22c55e] font-semibold">{fmt(cardData.previousNet)}</span> in {cardData.previousRangeLabel}
            </span>
          </div>
        </div>
        
        <button
          onClick={() => navigate('/cashflow')}
          className="flex items-center gap-1.5 text-[11px] font-black text-[#4e617d] hover:text-white transition-all group"
        >
          VIEW MORE
          <span className="material-symbols-outlined text-[16px] transition-transform group-hover:translate-x-0.5">north_east</span>
        </button>
      </div>

      <div className="flex-1 min-h-0 flex items-end justify-between relative px-2 mt-2">
        {/* Background Grid Lines */}
        <div className="absolute inset-0 flex flex-col justify-between py-2 pointer-events-none">
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/[0.03] w-full" />
          <div className="border-t border-white/[0.1] w-full relative">
            <span className="absolute -left-1 text-[9px] font-bold text-[#4e617d] -translate-y-1/2">{zeroLabel}</span>
          </div>
          <div className="border-t border-white/[0.03] w-full" />
        </div>

        {/* Dashed Benchmark Line (SVG) */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" viewBox="0 0 1000 200" preserveAspectRatio="none">
          <path 
            d={cardData.benchmarkPath} 
            fill="none" 
            stroke="rgba(255,255,255,0.2)" 
            strokeWidth="1.5" 
            strokeDasharray="6 6"
          />
          {cardData.benchmarkPoints.map((p, i) => {
            return <circle key={i} cx={p.x} cy={p.y} r="2.5" fill="white" className="opacity-30" />;
          })}
        </svg>

        {/* Bars Data */}
        {cardData.bars.map((item, i) => (
          <div key={i} className="group relative flex-1 flex flex-col items-center select-none cursor-pointer">
            <div className="absolute inset-0 -top-4 -bottom-4 bg-white/[0.03] rounded-lg opacity-0 group-hover:opacity-100 transition-opacity mx-0.5" />
            <div 
              className={`relative w-2.5 rounded-sm transition-all duration-300 z-10 ${item.pos ? 'bg-[#22c55e]' : 'bg-[#ef4444]'} hover:w-4`}
              style={{ 
                height: `${item.h}px`, 
                marginBottom: item.pos ? '60px' : 'auto', 
                marginTop: item.pos ? 'auto' : '60px' 
              }} 
            />
            <span className="mt-2 app-text-label !text-[9px] !text-[#4e617d] group-hover:text-white transition-colors">{item.m}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

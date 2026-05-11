import { useState } from 'react';
import type { RecurringEvent } from '../../contexts/RecurringEventsContext';
import RecurringLineChart from './RecurringLineChart';
import type { HistoryEntry } from '../../data/recurrings';
import { formatMoney, getCurrencySymbol } from '../../lib/currency';

interface RecurringDetailProps {
  event: RecurringEvent | null;
  currencyCode: string;
  onMarkOccurred: (id: string, amount?: number) => void;
  onUnmarkOccurrence: (eventId: string, occurrenceId: string) => void;
  onRemove: (id: string) => void;
  onClose?: () => void;
}

const FREQ_LABEL: Record<string, string> = {
  weekly: 'Weekly',
  'bi-weekly': 'Bi-Weekly',
  monthly: 'Monthly',
  annually: 'Annually',
  custom: 'Custom',
};

function formatDate(isoDate: string): string {
  const d = new Date(isoDate + 'T12:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function RecurringDetail({ event, currencyCode, onMarkOccurred, onUnmarkOccurrence, onRemove, onClose }: RecurringDetailProps) {
  const [markAmount, setMarkAmount] = useState('');
  const [confirming, setConfirming] = useState(false);

  if (!event) return (
    <div className="flex-1 flex items-center justify-center text-[#4e617d] font-bold uppercase tracking-widest animate-pulse font-public-sans">
      Select a recurring event
    </div>
  );

  const fmt = (num: number) => formatMoney(num, currencyCode);
  const currencySymbol = getCurrencySymbol(currencyCode);

  const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const currentYear = new Date().getFullYear();

  // Build chart data for the full current year so the chart is always visible.
  const monthlyTotals = Array.from({ length: 12 }, () => 0);
  event.occurrences.forEach((occ) => {
    const d = new Date(`${occ.date}T12:00:00`);
    if (d.getFullYear() === currentYear) {
      monthlyTotals[d.getMonth()] += occ.amount;
    }
  });

  // If there are no recorded occurrences, show a projection at the next occurrence month.
  if (event.occurrences.length === 0) {
    const projectedDate = new Date(`${event.nextDate}T12:00:00`);
    if (projectedDate.getFullYear() === currentYear) {
      monthlyTotals[projectedDate.getMonth()] = event.amount;
    }
  }

  const chartData: HistoryEntry[] = monthLabels.map((month, index) => ({
    month,
    amount: monthlyTotals[index],
  }));

  // Key stats
  const totalSpent = event.occurrences.reduce((s, o) => s + o.amount, 0);
  const avgAmount = event.occurrences.length
    ? totalSpent / event.occurrences.length
    : event.amount;

  const metricYears = [currentYear, currentYear - 1, currentYear - 2, currentYear - 3];
  const yearlyMetrics = metricYears.map((year) => {
    const yearlyOccurrences = event.occurrences.filter((occ) => {
      const d = new Date(`${occ.date}T12:00:00`);
      return d.getFullYear() === year;
    });
    const spentPerYear = yearlyOccurrences.reduce((sum, occ) => sum + occ.amount, 0);
    const avgTransaction = yearlyOccurrences.length > 0 ? spentPerYear / yearlyOccurrences.length : 0;
    return { year, spentPerYear, avgTransaction };
  });

  const handleConfirmOccurred = () => {
    const amt = parseFloat(markAmount) || event.amount;
    onMarkOccurred(event.id, amt);
    setMarkAmount('');
    setConfirming(false);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-y-auto no-scrollbar bg-[#020914]/30 font-public-sans">
      <div className="p-6 md:p-12 space-y-8 md:space-y-12">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:justify-between items-start gap-6">
          <div className="space-y-6 flex-1 w-full">
            <div className="flex items-center justify-between md:justify-start gap-2">
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-[1px] uppercase ${event.categoryClass} border border-white/5`}>
                  {event.categoryEmoji} {event.category}
                </span>
                {event.source === 'manual' && (
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-[1px] uppercase bg-white/[0.03] text-[#4e617d] border border-white/5">
                    Manual
                  </span>
                )}
              </div>
              
              {onClose && (
                <button
                  onClick={onClose}
                  className="md:hidden w-10 h-10 flex items-center justify-center rounded-full bg-white/5 text-[#8a94a6]"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-4 md:gap-6">
              <div className="w-12 h-12 md:w-16 md:h-16 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-center text-[24px] md:text-[36px] shadow-lg">
                {event.icon}
              </div>
              <h2 className="app-text-title !text-[20px] md:!text-[28px]">{event.name}</h2>
            </div>
          </div>

          <div className="text-left md:text-right space-y-1 w-full md:w-auto">
            <p className="app-text-label">Next occurrence</p>
            <h3 className="app-text-title !text-[24px] md:!text-[32px] tabular-nums">{fmt(event.amount)}</h3>
            <p className="app-text-data text-[#8a94a6]">{formatDate(event.nextDate)}</p>
          </div>
        </div>

        {/* Config chips */}
        <div className="space-y-4">
          <h5 className="app-text-label">Configuration</h5>
          <div className="flex flex-wrap gap-2">
            <Chip label="Frequency" value={FREQ_LABEL[event.frequency] ?? event.frequency} />
            <Chip label="Amount" value={fmt(event.amount)} />
            {event.notes && <Chip label="Note" value={event.notes} />}
          </div>
        </div>

        {/* Mark as Occurred */}
        <div className="space-y-3">
          <h5 className="app-text-label">Record occurrence</h5>
          {!confirming ? (
            <button
              onClick={() => { setConfirming(true); setMarkAmount(String(event.amount)); }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#22c55e]/10 border border-[#22c55e]/20 text-[#22c55e] text-[12px] font-extrabold hover:bg-[#22c55e]/20 transition-all"
            >
              <span className="material-symbols-outlined text-[16px]">check_circle</span>
              Mark as Occurred
            </button>
          ) : (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-[#4e617d] font-bold">{currencySymbol}</span>
                <input
                  type="number"
                  value={markAmount}
                  onChange={e => setMarkAmount(e.target.value)}
                  className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-7 pr-3 py-2 text-[13px] font-semibold text-white focus:outline-none focus:border-[#22c55e]/50 transition-colors"
                  autoFocus
                />
              </div>
              <button
                onClick={handleConfirmOccurred}
                className="px-4 py-2 rounded-xl bg-[#22c55e] text-white text-[12px] font-extrabold hover:bg-[#16a34a] transition-all shrink-0"
              >
                Confirm
              </button>
              <button
                onClick={() => setConfirming(false)}
                className="text-[#4e617d] hover:text-white transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
          )}
        </div>

        {/* History + key metrics */}
        <div className="pt-2 space-y-4">
          <RecurringLineChart data={chartData} />

          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
            <div className="grid grid-cols-2 md:grid-cols-3 px-5 py-3 border-b border-white/[0.06]">
              <p className="text-[12px] font-extrabold text-white">Key metrics</p>
              <p className="hidden md:block text-[12px] font-semibold text-[#8a94a6] text-right">Spent per year</p>
              <p className="text-[12px] font-semibold text-[#8a94a6] text-right">Avg transaction</p>
            </div>

            <div className="divide-y divide-white/[0.05]">
              {yearlyMetrics.map((row) => (
                <div key={row.year} className="grid grid-cols-2 md:grid-cols-3 px-5 py-2.5">
                  <p className="text-[12px] text-[#8a94a6]">{row.year}</p>
                  <p className="hidden md:block text-[12px] text-white tabular-nums text-right">{fmt(row.spentPerYear)}</p>
                  <p className="text-[12px] text-white tabular-nums text-right">{fmt(row.avgTransaction)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
            <StatCard label="Total spent" value={fmt(totalSpent)} />
            <StatCard label="Avg occurrence" value={fmt(avgAmount)} />
            <div className="col-span-2 md:col-span-1">
              <StatCard label="Occurrences" value={String(event.occurrences.length)} />
            </div>
          </div>
        </div>

        {/* Occurrences list */}
        <div className="space-y-6 pb-12">
          <h5 className="app-text-label">Occurrence history</h5>
          {event.occurrences.length === 0 ? (
            <p className="text-[13px] text-[#2e3f54]">No occurrences recorded yet. Use "Mark as Occurred" when the event happens.</p>
          ) : (
            <div className="space-y-1">
              {event.occurrences.map(occ => (
                <div key={occ.id} className="flex items-center justify-between p-3 md:p-4 rounded-xl hover:bg-white/[0.02] transition-all group">
                  <div className="flex items-center gap-3 md:gap-4">
                    <div className="w-20 md:w-24 text-[11px] md:text-[12px] font-bold text-[#4e617d]">{formatDate(occ.date)}</div>
                    <span className="material-symbols-outlined text-[14px] text-[#22c55e]">check_circle</span>
                    <span className="hidden md:inline text-[13px] font-semibold text-[#8a94a6]">Occurred</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[14px] font-bold text-white tabular-nums">{fmt(occ.amount)}</span>
                    <button
                      onClick={() => onUnmarkOccurrence(event.id, occ.id)}
                      title="Remove this occurrence"
                      className="opacity-100 md:opacity-0 group-hover:opacity-100 w-8 h-8 md:w-6 md:h-6 flex items-center justify-center rounded-lg text-[#4e617d] hover:text-red-400 hover:bg-red-400/10 transition-all"
                    >
                      <span className="material-symbols-outlined text-[14px] md:text-[12px]">close</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Danger zone */}
        <div className="border-t border-white/[0.05] pt-8 pb-12">
          <button
            onClick={() => onRemove(event.id)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-[12px] font-bold text-[#4e617d] hover:text-red-400 hover:bg-red-400/5 border border-transparent hover:border-red-400/10 transition-all"
          >
            <span className="material-symbols-outlined text-[16px]">delete</span>
            Remove event
          </button>
        </div>

      </div>
    </div>
  );
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-2 rounded-xl bg-white/[0.03] border border-white/5 flex items-center gap-2 hover:bg-white/[0.05] transition-all cursor-default">
      <span className="text-[12px] font-medium text-[#4e617d]">{label}</span>
      <span className="text-[12px] font-bold text-white">{value}</span>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.05] space-y-1">
      <p className="text-[10px] font-bold text-[#4e617d] uppercase tracking-wider">{label}</p>
      <p className="text-[18px] font-extrabold text-white tabular-nums">{value}</p>
    </div>
  );
}



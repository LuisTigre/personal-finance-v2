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
    <div className="flex-1 flex flex-col h-full overflow-y-auto no-scrollbar bg-transparent font-public-sans">
      <div className="p-6 md:p-10 space-y-10 md:space-y-12">

        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:justify-between items-start gap-8">
          <div className="flex items-center gap-6 flex-1 w-full">
            <div className="w-16 h-16 md:w-20 md:h-20 rounded-[2rem] bg-[#162442] border border-white/10 flex items-center justify-center text-[32px] md:text-[40px] shadow-2xl shrink-0">
              {event.icon}
            </div>
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className={`table-tag-condensed ${event.categoryClass} !px-2.5 !py-1 !text-[10px]`}>
                  <span>{event.categoryEmoji}</span>
                  {event.category}
                </span>
                {event.source === 'manual' && (
                  <span className="table-tag-condensed !bg-white/[0.04] !text-[#4e617d] !px-2.5 !py-1 !text-[10px]">Manual</span>
                )}
              </div>
              <h2 className="app-text-title !text-[24px] md:!text-[32px] truncate">{event.name}</h2>
            </div>
          </div>

          <div className="text-left md:text-right space-y-1 w-full md:w-auto p-5 rounded-3xl bg-white/[0.03] border border-white/5">
            <p className="app-text-label !text-[#5b96f1] !text-[9px]">Standard next payment</p>
            <h3 className="app-text-title !text-[28px] md:!text-[36px] tabular-nums text-white">{fmt(event.amount)}</h3>
            <p className="app-text-data !text-[12px] text-[#4e617d]">{formatDate(event.nextDate)}</p>
          </div>
        </div>

        {/* Config Summary Chips */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 px-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#5b96f1]" />
            <h5 className="app-text-label">Configuration</h5>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Chip label="Cycle" value={FREQ_LABEL[event.frequency] ?? event.frequency} />
            <Chip label="Base Amount" value={fmt(event.amount)} />
            {event.notes && <Chip label="Notes" value={event.notes} />}
            <Chip label="Strategy" value={event.autoReviewType === 'always' ? 'Auto-Review' : 'Manual Review'} />
          </div>
        </div>

        {/* Record Occurrence Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 px-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]" />
            <h5 className="app-text-label">Record occurrence</h5>
          </div>
          
          {!confirming ? (
            <button
              onClick={() => { setConfirming(true); setMarkAmount(String(event.amount)); }}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#22c55e]/10 border border-[#22c55e]/20 text-[#22c55e] text-[13px] font-extrabold hover:bg-[#22c55e]/20 active:scale-[0.98] transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              Mark as Paid
            </button>
          ) : (
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] animate-in fade-in zoom-in-95">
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
                className="px-5 py-2 rounded-xl bg-[#22c55e] text-white text-[12px] font-extrabold hover:bg-[#16a34a] transition-all shrink-0 shadow-[0_4px_12px_rgba(34,197,94,0.3)]"
              >
                Confirm
              </button>
              <button
                onClick={() => setConfirming(false)}
                className="w-9 h-9 flex items-center justify-center text-[#4e617d] hover:text-white transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
          )}
        </div>

        {/* History + Key Metrics */}
        <div className="pt-2 space-y-6">
          <div className="flex items-center gap-2 px-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#5b96f1]" />
            <h5 className="app-text-label">Insights & History</h5>
          </div>

          <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 md:p-8 space-y-8">
            <RecurringLineChart data={chartData} />

            {/* Yearly Table */}
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.01] overflow-hidden">
              <div className="grid grid-cols-2 md:grid-cols-3 px-5 py-3 border-b border-white/[0.06] bg-white/[0.02]">
                <p className="app-text-label !text-[8px]">Year</p>
                <p className="hidden md:block app-text-label !text-[8px] text-right">Spent total</p>
                <p className="app-text-label !text-[8px] text-right">Avg txn</p>
              </div>
              <div className="divide-y divide-white/[0.04]">
                {yearlyMetrics.map((row) => (
                  <div key={row.year} className="grid grid-cols-2 md:grid-cols-3 px-5 py-3 hover:bg-white/[0.02] transition-colors">
                    <p className="app-text-data !text-[12px] text-[#8a94a6]">{row.year}</p>
                    <p className="hidden md:block app-text-data !text-[12px] text-white tabular-nums text-right">{fmt(row.spentPerYear)}</p>
                    <p className="app-text-data !text-[12px] text-white tabular-nums text-right">{fmt(row.avgTransaction)}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Stat Cards Row */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <StatCard label="Life Spent" value={fmt(totalSpent)} />
              <StatCard label="Avg Payout" value={fmt(avgAmount)} />
              <div className="col-span-2 md:col-span-1">
                <StatCard label="Occurrences" value={String(event.occurrences.length)} />
              </div>
            </div>
          </div>
        </div>

        {/* History List */}
        <div className="space-y-4 pb-20">
          <div className="flex items-center gap-2 px-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4e617d]" />
            <h5 className="app-text-label">Payment Log</h5>
          </div>

          <div className="space-y-px">
            {event.occurrences.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center rounded-[2rem] border border-dashed border-white/5 bg-white/[0.01]">
                <span className="material-symbols-outlined text-[24px] text-[#2e3f54] mb-2">history</span>
                <p className="app-text-label !text-[#4e617d] !normal-case !tracking-normal">No history recorded</p>
              </div>
            ) : (
              event.occurrences.slice().reverse().map(occ => (
                <div key={occ.id} className="flex items-center justify-between px-5 py-4 rounded-2xl hover:bg-white/[0.03] transition-all group border-b border-white/[0.02]">
                  <div className="flex items-center gap-5">
                    <div className="w-8 h-8 rounded-lg bg-[#22c55e]/10 border border-[#22c55e]/20 flex items-center justify-center text-[#22c55e]">
                      <span className="material-symbols-outlined text-[16px]">check</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="app-text-data !text-[14px]">Confirmed Payout</span>
                      <span className="app-text-label !text-[8px] !text-[#4e617d]">{formatDate(occ.date)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-5">
                    <span className="app-text-data !text-[15px] tabular-nums">{fmt(occ.amount)}</span>
                    <button
                      onClick={() => onUnmarkOccurrence(event.id, occ.id)}
                      className="w-9 h-9 flex items-center justify-center text-[#ef4444]/40 hover:text-[#ef4444] hover:bg-[#ef4444]/5 rounded-xl opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <span className="material-symbols-outlined text-[18px]">undo</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Danger zone */}
        <div className="border-t border-white/[0.05] pt-10 pb-16">
          <button
            onClick={() => onRemove(event.id)}
            className="w-full py-4 rounded-2xl bg-[#ef4444]/[0.02] border border-[#ef4444]/10 text-[#ef4444]/50 hover:bg-[#ef4444]/5 hover:text-[#ef4444] transition-all text-[13px] font-bold flex items-center justify-center gap-2 group"
          >
            <span className="material-symbols-outlined text-[18px] group-hover:rotate-12 transition-transform">delete_forever</span>
            Terminate Recurring Event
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



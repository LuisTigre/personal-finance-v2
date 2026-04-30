import { useState } from 'react';
import type { RecurringEvent } from '../../contexts/RecurringEventsContext';
import RecurringLineChart from './RecurringLineChart';
import type { HistoryEntry } from '../../data/recurrings';

interface RecurringDetailProps {
  event: RecurringEvent | null;
  onMarkOccurred: (id: string, amount?: number) => void;
  onRemove: (id: string) => void;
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

export default function RecurringDetail({ event, onMarkOccurred, onRemove }: RecurringDetailProps) {
  const [markAmount, setMarkAmount] = useState('');
  const [confirming, setConfirming] = useState(false);

  if (!event) return (
    <div className="flex-1 flex items-center justify-center text-[#4e617d] font-bold uppercase tracking-widest animate-pulse">
      Select a recurring event
    </div>
  );

  const fmt = (num: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);

  // Build chart data from occurrences (last 12)
  const chartData: HistoryEntry[] = event.occurrences
    .slice(0, 12)
    .reverse()
    .map(o => ({ month: o.date.slice(0, 7), amount: o.amount }));

  // Key stats
  const totalSpent = event.occurrences.reduce((s, o) => s + o.amount, 0);
  const avgAmount = event.occurrences.length
    ? totalSpent / event.occurrences.length
    : event.amount;

  const handleConfirmOccurred = () => {
    const amt = parseFloat(markAmount) || event.amount;
    onMarkOccurred(event.id, amt);
    setMarkAmount('');
    setConfirming(false);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-y-auto no-scrollbar bg-[#020914]/30">
      <div className="p-12 space-y-12">

        {/* Header */}
        <div className="flex justify-between items-start">
          <div className="space-y-6 flex-1">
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
            <div className="flex items-center gap-6">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-center text-[36px] shadow-lg">
                {event.icon}
              </div>
              <h2 className="app-text-title !text-[28px]">{event.name}</h2>
            </div>
          </div>

          <div className="text-right space-y-1">
            <p className="app-text-label">Next occurrence</p>
            <h3 className="app-text-title !text-[32px] tabular-nums">{fmt(event.amount)}</h3>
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
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-[#4e617d] font-bold">$</span>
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

        {/* Chart - only when there are occurrences */}
        {chartData.length >= 2 && (
          <div className="pt-6 relative">
            <h5 className="app-text-label mb-4">History</h5>
            <RecurringLineChart data={chartData} />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-1/2 bg-[#5b96f1]/5 blur-[80px] -z-10" />
          </div>
        )}

        {/* Key stats */}
        {event.occurrences.length > 0 && (
          <div className="grid grid-cols-3 gap-4">
            <StatCard label="Total spent" value={fmt(totalSpent)} />
            <StatCard label="Avg occurrence" value={fmt(avgAmount)} />
            <StatCard label="Occurrences" value={String(event.occurrences.length)} />
          </div>
        )}

        {/* Occurrences list */}
        <div className="space-y-6 pb-12">
          <h5 className="app-text-label">Occurrence history</h5>
          {event.occurrences.length === 0 ? (
            <p className="text-[13px] text-[#2e3f54]">No occurrences recorded yet. Use "Mark as Occurred" when the event happens.</p>
          ) : (
            <div className="space-y-0.5">
              {event.occurrences.map(occ => (
                <div key={occ.id} className="flex items-center justify-between p-4 rounded-xl hover:bg-white/[0.02] transition-all group">
                  <div className="flex items-center gap-4">
                    <div className="w-24 text-[12px] font-bold text-[#4e617d]">{formatDate(occ.date)}</div>
                    <span className="material-symbols-outlined text-[14px] text-[#22c55e]">check_circle</span>
                    <span className="text-[13px] font-semibold text-[#8a94a6]">Occurred</span>
                  </div>
                  <span className="text-[14px] font-bold text-white tabular-nums">{fmt(occ.amount)}</span>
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



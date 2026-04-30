import { useRef } from 'react';
import type { RecurringEvent } from '../../contexts/RecurringEventsContext';
import RecurringSummaryCard from './RecurringSummaryCard';

interface RecurringFeedProps {
  events: RecurringEvent[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNewEvent: (anchorRect: DOMRect | null) => void;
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
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function RecurringFeed({ events, selectedId, onSelect, onNewEvent }: RecurringFeedProps) {
  const newBtnRef = useRef<HTMLButtonElement>(null);
  const fmt = (num: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);

  const totalPerMonth = events.reduce((sum, e) => {
    if (!e.isActive) return sum;
    switch (e.frequency) {
      case 'weekly':    return sum + e.amount * 4.33;
      case 'bi-weekly': return sum + e.amount * 2.17;
      case 'monthly':   return sum + e.amount;
      case 'annually':  return sum + e.amount / 12;
      default:          return sum + e.amount;
    }
  }, 0);

  const today = new Date().toISOString().split('T')[0];
  const upcoming = events
    .filter(e => e.isActive && e.nextDate >= today)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate));
  const overdue = events
    .filter(e => e.isActive && e.nextDate < today)
    .sort((a, b) => b.nextDate.localeCompare(a.nextDate));

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#010810] border-r border-white/[0.05]">
      <div className="flex-1 overflow-y-auto no-scrollbar">
        <div className="p-8 space-y-10">

          {/* Summary Card */}
          <RecurringSummaryCard
            leftToPay={upcoming.reduce((s, e) => s + e.amount, 0)}
            paidSoFar={overdue.reduce((s, e) => s + e.amount, 0)}
          />

          {/* Monthly estimate */}
          {events.length > 0 && (
            <div className="flex items-center gap-2 -mt-4">
              <span className="text-[11px] text-[#4e617d]">Estimated monthly spend</span>
              <span className="text-[11px] font-extrabold text-[#5b96f1] tabular-nums">{fmt(totalPerMonth)}</span>
            </div>
          )}

          {/* Upcoming */}
          {upcoming.length > 0 && (
            <div className="space-y-1">
              <div className="table-header-condensed bg-transparent px-0 border-none">
                <span className="table-text-header">Upcoming</span>
              </div>
              <div className="space-y-0.5">
                {upcoming.map(event => (
                  <EventRow key={event.id} event={event} isSelected={selectedId === event.id} onSelect={onSelect} fmt={fmt} />
                ))}
              </div>
            </div>
          )}

          {/* Overdue */}
          {overdue.length > 0 && (
            <div className="space-y-1">
              <div className="table-header-condensed bg-transparent px-0 border-none">
                <span className="table-text-header text-orange-400/70">Overdue</span>
              </div>
              <div className="space-y-0.5">
                {overdue.map(event => (
                  <EventRow key={event.id} event={event} isSelected={selectedId === event.id} onSelect={onSelect} fmt={fmt} overdue />
                ))}
              </div>
            </div>
          )}

          {/* Empty state */}
          {events.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
              <span className="text-[48px]">🔄</span>
              <p className="text-[14px] font-bold text-[#4e617d]">No recurring events yet</p>
              <p className="text-[12px] text-[#2e3f54]">
                Add an event below, or set one up from a transaction
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Add new event button */}
      <div className="px-8 py-4 border-t border-white/[0.05] shrink-0">
        <button
          ref={newBtnRef}
          onClick={() => onNewEvent(newBtnRef.current?.getBoundingClientRect() ?? null)}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-white/10 text-[12px] font-bold text-[#4e617d] hover:text-[#5b96f1] hover:border-[#5b96f1]/30 hover:bg-[#5b96f1]/5 transition-all"
        >
          <span className="material-symbols-outlined text-[16px]">add</span>
          New Recurring Event
        </button>
      </div>
    </div>
  );
}

function EventRow({
  event, isSelected, onSelect, fmt, overdue = false,
}: {
  event: RecurringEvent;
  isSelected: boolean;
  onSelect: (id: string) => void;
  fmt: (n: number) => string;
  overdue?: boolean;
}) {
  return (
    <div
      onClick={() => onSelect(event.id)}
      className={`table-row-condensed border-none cursor-pointer ${isSelected ? 'is-selected' : ''}`}
    >
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <div className={`w-8 text-[10px] font-bold whitespace-nowrap ${overdue ? 'text-orange-400/70' : 'text-[#4e617d]'}`}>
          {formatDate(event.nextDate)}
        </div>
        <div className="w-8 h-8 rounded-lg bg-white/[0.03] border border-white/5 flex items-center justify-center text-[16px] shrink-0">
          {event.icon}
        </div>
        <div className="flex flex-col min-w-0 ml-1">
          <span className="table-text-primary truncate">{event.name}</span>
          <span className="table-text-secondary !text-[9px] uppercase tracking-[0.5px]">
            {FREQ_LABEL[event.frequency] ?? event.frequency}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <div className={`table-tag-condensed ${event.categoryClass} !px-2 !py-0.5 !text-[8px]`}>
          <span>{event.categoryEmoji}</span>
          {event.category}
        </div>
        <div className="w-20 text-right">
          <span className="table-text-amount !font-bold !text-[13px]">{fmt(event.amount)}</span>
        </div>
      </div>
    </div>
  );
}

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { RecurringEvent } from '../../contexts/RecurringEventsContext';
import RecurringSummaryCard from './RecurringSummaryCard';
import { formatMoney } from '../../lib/currency';

interface RecurringFeedProps {
  events: RecurringEvent[];
  currencyCode: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNewEvent: (anchorRect: DOMRect | null) => void;
  onEdit: (event: RecurringEvent) => void;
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
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function RecurringFeed({ events, currencyCode, selectedId, onSelect, onNewEvent, onEdit, onRemove }: RecurringFeedProps) {
  const newBtnRef = useRef<HTMLButtonElement>(null);
  const fmt = (num: number) => formatMoney(num, currencyCode);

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
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#010810] border-r border-white/[0.05] font-public-sans">
      <div className="flex-1 overflow-y-auto no-scrollbar">
        <div className="p-4 md:p-8 space-y-8 md:space-y-10">

          {/* Summary Card */}
          <div className="px-1">
            <RecurringSummaryCard
              currencyCode={currencyCode}
              leftToPay={upcoming.reduce((s, e) => s + e.amount, 0)}
              paidSoFar={overdue.reduce((s, e) => s + e.amount, 0)}
            />
          </div>

          {/* Monthly estimate */}
          {events.length > 0 && (
            <div className="flex items-center gap-2 px-1 -mt-4">
              <span className="text-[11px] text-[#4e617d]">Estimated monthly spend</span>
              <span className="text-[11px] font-extrabold text-[#5b96f1] tabular-nums">{fmt(totalPerMonth)}</span>
            </div>
          )}

          {/* Upcoming */}
          {upcoming.length > 0 && (
            <div className="space-y-2">
              <div className="table-header-condensed bg-transparent px-1 border-none">
                <span className="text-[11px] font-bold text-[#4e617d] uppercase tracking-widest">Upcoming</span>
              </div>
              <div className="space-y-1">
                {upcoming.map(event => (
                  <EventRow key={event.id} event={event} isSelected={selectedId === event.id} onSelect={onSelect} fmt={fmt} onEdit={onEdit} onRemove={onRemove} />
                ))}
              </div>
            </div>
          )}

          {/* Overdue */}
          {overdue.length > 0 && (
            <div className="space-y-2">
              <div className="table-header-condensed bg-transparent px-1 border-none">
                <span className="text-[11px] font-bold text-orange-400/70 uppercase tracking-widest">Overdue</span>
              </div>
              <div className="space-y-1">
                {overdue.map(event => (
                  <EventRow key={event.id} event={event} isSelected={selectedId === event.id} onSelect={onSelect} fmt={fmt} overdue onEdit={onEdit} onRemove={onRemove} />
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
      <div className="px-6 md:px-8 py-4 border-t border-white/[0.05] shrink-0">
        <button
          ref={newBtnRef}
          onClick={() => onNewEvent(newBtnRef.current?.getBoundingClientRect() ?? null)}
          className="w-full flex items-center justify-center gap-2 py-3 md:py-2.5 rounded-xl border border-dashed border-white/10 text-[13px] md:text-[12px] font-bold text-[#4e617d] hover:text-[#5b96f1] hover:border-[#5b96f1]/30 hover:bg-[#5b96f1]/5 transition-all"
        >
          <span className="material-symbols-outlined text-[18px] md:text-[16px]">add</span>
          New Recurring Event
        </button>
      </div>
    </div>
  );
}

function EventRow({
  event, isSelected, onSelect, fmt, overdue = false, onEdit, onRemove,
}: {
  event: RecurringEvent;
  isSelected: boolean;
  onSelect: (id: string) => void;
  fmt: (n: number) => string;
  overdue?: boolean;
  onEdit: (event: RecurringEvent) => void;
  onRemove: (id: string) => void;
}) {
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const handleMenuOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (menuPos) { setMenuPos(null); return; }
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      setMenuPos({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
    }
  };

  return (
    <div
      onClick={() => onSelect(event.id)}
      className={`flex items-center min-h-[56px] px-3 md:px-4 py-2 rounded-xl border border-transparent transition-all cursor-pointer group ${isSelected ? 'bg-white/[0.08] border-white/10 shadow-lg' : 'hover:bg-white/[0.03]'}`}
    >
      <div className="flex items-center gap-3 md:gap-4 flex-1 min-w-0">
        <div className={`w-8 text-[10px] md:text-[11px] font-bold whitespace-nowrap ${overdue ? 'text-orange-400/70' : 'text-[#4e617d]'}`}>
          {formatDate(event.nextDate)}
        </div>
        <div className="w-9 h-9 md:w-8 md:h-8 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-center text-[18px] md:text-[16px] shrink-0 shadow-inner">
          {event.icon}
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-[14px] font-bold text-white truncate">{event.name}</span>
          <span className="text-[9px] font-extrabold text-[#4e617d] uppercase tracking-[1px]">
            {FREQ_LABEL[event.frequency] ?? event.frequency}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 md:gap-4 shrink-0">
        <div className={`hidden sm:flex table-tag-condensed ${event.categoryClass} !px-2 !py-0.5 !text-[8px]`}>
          <span>{event.categoryEmoji}</span>
          {event.category}
        </div>
        <div className="w-16 md:w-20 text-right">
          <span className="text-[14px] md:text-[13px] font-bold text-[#5b96f1] tabular-nums">{fmt(event.amount)}</span>
        </div>

        {/* More menu button */}
        <button
          ref={btnRef}
          onClick={handleMenuOpen}
          className="w-8 h-8 md:w-7 md:h-7 flex items-center justify-center bg-white/[0.06] hover:bg-white/10 rounded-lg transition-colors"
        >
          <span className="material-symbols-outlined text-[18px] md:text-[16px] text-[#8a94a6]">more_horiz</span>
        </button>
      </div>

      {/* Dropdown portalled to body */}
      {menuPos && createPortal(
        <>
          <div className="fixed inset-0 z-[299]" onMouseDown={() => setMenuPos(null)} />
          <div
            style={{ top: menuPos.top, right: menuPos.right }}
            className="fixed z-[300] w-40 bg-[#0d1b30] border border-white/10 rounded-2xl py-1 shadow-2xl"
          >
            <button
              onClick={(e) => { e.stopPropagation(); setMenuPos(null); onEdit(event); }}
              className="w-full flex items-center gap-3 px-4 py-3 text-[13px] font-semibold text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all"
            >
              <span className="material-symbols-outlined text-[16px]">edit</span>
              Edit
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); setMenuPos(null); onRemove(event.id); }}
              className="w-full flex items-center gap-3 px-4 py-3 text-[13px] font-semibold text-red-400/70 hover:text-red-400 hover:bg-red-400/5 transition-all"
            >
              <span className="material-symbols-outlined text-[16px]">delete</span>
              Remove
            </button>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}

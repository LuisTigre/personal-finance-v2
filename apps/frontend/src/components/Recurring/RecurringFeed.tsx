import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { RecurringEvent } from '../../contexts/RecurringEventsContext';
import RecurringSummaryCard from './RecurringSummaryCard';
import { formatMoney } from '../../lib/currency';
import { formatRegistered, partitionFresh } from '../../lib/listDates';
import EditIcon from '../Shared/EditIcon';

interface RecurringFeedProps {
  events: RecurringEvent[];
  freshIds?: string[];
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

export default function RecurringFeed({ events, freshIds = [], currencyCode, selectedId, onSelect, onNewEvent, onEdit, onRemove }: RecurringFeedProps) {
  const newBtnRef = useRef<HTMLButtonElement>(null);
  const fmt = (num: number) => formatMoney(num, currencyCode, { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const totalPerMonth = events.reduce((sum, e) => {
    if (!e.isActive) return sum;
    switch (e.frequency) {
      case 'weekly': return sum + e.amount * 4.33;
      case 'bi-weekly': return sum + e.amount * 2.17;
      case 'monthly': return sum + e.amount;
      case 'annually': return sum + e.amount / 12;
      default: return sum + e.amount;
    }
  }, 0);

  const today = new Date().toISOString().split('T')[0];
  const { fresh, rest } = partitionFresh(events, freshIds);
  const upcoming = rest
    .filter(e => e.isActive && e.nextDate >= today)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate));
  const overdue = rest
    .filter(e => e.isActive && e.nextDate < today)
    .sort((a, b) => b.nextDate.localeCompare(a.nextDate));

  // This month's cycle: what was marked paid this month, and what is still due
  // by the end of it (overdue bills included, since they are not paid yet).
  const thisMonth = today.slice(0, 7);
  const paidThisMonth = events.reduce(
    (sum, e) => sum + e.occurrences.filter(o => o.date.startsWith(thisMonth)).reduce((s, o) => s + o.amount, 0),
    0,
  );
  const dueThisMonth = events
    .filter(e => e.isActive && e.nextDate.slice(0, 7) <= thisMonth)
    .reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#010810] font-public-sans">

      {/* Scrollable Feed Area */}
      <div className="flex-1 overflow-y-auto no-scrollbar pt-6 md:pt-10">
        <div className="px-4 md:px-8 space-y-10 md:space-y-12">

          {/* Summary Card Area */}
          <div className="space-y-6">
            <RecurringSummaryCard
              currencyCode={currencyCode}
              leftToPay={dueThisMonth}
              paidSoFar={paidThisMonth}
            />

            {/* Monthly estimate stats */}
            {events.length > 0 && (
              <div className="flex items-center justify-between px-4 py-4 rounded-[24px] bg-white/[0.02] border border-white/5">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-black uppercase tracking-[1.5px] text-[#4e617d]">Estimated monthly</span>
                  <span className="text-[20px] font-black text-[#5b96f1] leading-none">{fmt(totalPerMonth)}</span>
                </div>
                <div className="w-px h-8 bg-white/5" />
                <div className="flex flex-col gap-1 text-right">
                  <span className="text-[10px] font-black uppercase tracking-[1.5px] text-[#4e617d]">Active events</span>
                  <span className="text-[20px] font-black text-white leading-none">{events.filter(e => e.isActive).length}</span>
                </div>
              </div>
            )}
          </div>

          {/* Feed Sections */}
          <div className="space-y-10 pb-32">

            {fresh.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 px-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3fb950]" />
                  <h5 className="app-text-label !text-[#3fb950]">Just added</h5>
                </div>
                <div className="space-y-px">
                  {fresh.map(event => (
                    <EventRow key={event.id} event={event} isSelected={selectedId === event.id} onSelect={onSelect} fmt={fmt} onEdit={onEdit} onRemove={onRemove} />
                  ))}
                </div>
              </div>
            )}

            {/* Upcoming Section */}
            {upcoming.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 px-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b96f1]" />
                  <h5 className="app-text-label !text-[#5b96f1]">Upcoming Payments</h5>
                </div>
                <div className="space-y-px">
                  {upcoming.map(event => (
                    <EventRow key={event.id} event={event} isSelected={selectedId === event.id} onSelect={onSelect} fmt={fmt} onEdit={onEdit} onRemove={onRemove} />
                  ))}
                </div>
              </div>
            )}

            {/* Overdue Section */}
            {overdue.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 px-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ef4444]" />
                  <h5 className="app-text-label !text-[#ef4444]">Overdue / Unmarked</h5>
                </div>
                <div className="space-y-px">
                  {overdue.map(event => (
                    <EventRow key={event.id} event={event} isSelected={selectedId === event.id} onSelect={onSelect} fmt={fmt} overdue onEdit={onEdit} onRemove={onRemove} />
                  ))}
                </div>
              </div>
            )}

            {/* Empty State */}
            {events.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 px-6 text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
                <div className="w-20 h-20 rounded-full bg-white/[0.02] border border-white/5 flex items-center justify-center mb-6 shadow-inner">
                  <span className="material-symbols-outlined text-[32px] text-[#4e617d]">autorenew</span>
                </div>
                <h3 className="app-text-title !text-[20px] mb-2 text-white">No recurring events</h3>
                <p className="app-text-label !text-[#4e617d] !normal-case !tracking-normal max-w-[240px]">
                  Track your subscriptions, bills, and regular transfers in one place.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Action / Bottom Bar — mobile only */}
      <div className="md:hidden px-6 pt-6 pb-24 border-t border-white/[0.05] bg-[#010810]/80 backdrop-blur-xl shrink-0">
        <button
          ref={newBtnRef}
          onClick={() => onNewEvent(newBtnRef.current?.getBoundingClientRect() ?? null)}
          className="w-full flex items-center justify-center gap-3 px-6 h-14 rounded-[20px] bg-[#5b96f1] text-[14px] font-black uppercase tracking-[1.5px] text-white hover:bg-[#4a85e0] transition-all active:scale-[0.98] shadow-lg shadow-[#5b96f1]/20"
        >
          <span className="material-symbols-outlined text-[24px]">add</span>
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
      setMenuPos({ top: rect.bottom + 8, right: window.innerWidth - rect.right });
    }
  };

  return (
    <div
      onClick={() => onSelect(event.id)}
      className={`
        group relative flex items-center justify-between gap-3 p-3 md:p-5 rounded-[24px] border transition-all duration-300 mb-3 cursor-pointer
        ${isSelected
          ? 'bg-white/[0.04] border-[#5b96f1]/40 shadow-[0_12px_32px_rgba(91,150,241,0.15)]'
          : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.04] hover:border-white/10'}
        ${overdue && !isSelected ? '!border-[#ef4444]/25' : ''}
      `}
    >
      <div className="flex items-center gap-3 md:gap-4 flex-1 min-w-0 relative z-10">
        {/* Date Icon */}
        <div className={`
          flex flex-col items-center justify-center w-12 h-12 rounded-2xl shrink-0 transition-transform group-hover:scale-105
          ${overdue ? 'bg-[#ef4444]/10 border border-[#ef4444]/20 text-[#ef4444]' : 'bg-white/[0.03] border border-white/5 text-[#4e617d]'}
        `}>
          <span className="text-[9px] font-black uppercase tracking-tighter leading-none mb-0.5">
            {new Date(event.nextDate + 'T12:00:00').toLocaleDateString('en-US', { month: 'short' })}
          </span>
          <span className="text-[16px] font-black leading-none">
            {new Date(event.nextDate + 'T12:00:00').getDate()}
          </span>
        </div>

        {/* Brand Icon */}
        <div className="hidden sm:flex w-10 h-10 rounded-full bg-[#162442] border border-white/10 items-center justify-center text-[20px] shrink-0">
          {event.icon}
        </div>

        {/* Info */}
        <div className="flex flex-col min-w-0">
          <span className="text-[15px] font-black text-white leading-tight mb-1 truncate">{event.name}</span>
          {event.createdAt && (
            <span className="text-[10px] font-medium text-[#4e617d] mb-1">Registered {formatRegistered(event.createdAt)}</span>
          )}
          <div className="flex items-center gap-2">
            <span className={`text-[9px] font-black uppercase tracking-[1px] px-2 py-0.5 rounded-full ${overdue ? 'bg-[#ef4444]/10 text-[#ef4444]' : 'bg-white/5 text-[#4e617d]'}`}>
              {FREQ_LABEL[event.frequency] ?? event.frequency}
            </span>
            {event.notes && (
              <span className="text-[11px] text-[#4e617d] truncate italic font-medium">
                {event.notes}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right side: Amount + Actions */}
      <div className="flex items-center gap-2 md:gap-4 relative z-10 shrink-0">
        <div className="text-right flex flex-col items-end">
          <span className={`text-[17px] font-black tabular-nums leading-none whitespace-nowrap ${isSelected ? 'text-white' : 'text-[#5b96f1]'}`}>
            {fmt(event.amount)}
          </span>
          {overdue && !isSelected && (
            <span className="text-[9px] font-black text-[#ef4444] uppercase tracking-wider mt-1 animate-pulse">Overdue</span>
          )}
        </div>

        {/* Actions Button */}
        <button
          ref={btnRef}
          onClick={handleMenuOpen}
          className="w-9 h-9 md:w-10 md:h-10 flex items-center justify-center rounded-full bg-white/5 border border-white/5 hover:bg-white/10 hover:border-white/10 transition-all group/more active:scale-90"
        >
          <span className="material-symbols-outlined text-[20px] text-[#4e617d] group-hover/more:text-white">more_horiz</span>
        </button>
      </div>

      {/* Dropdown Menu */}
      {menuPos && createPortal(
        <>
          <div className="fixed inset-0 z-[299]" onMouseDown={() => setMenuPos(null)} />
          <div
            style={{ top: menuPos.top, right: menuPos.right }}
            className="fixed z-[300] w-48 bg-dark-neutral-surface border border-dark-neutral-border rounded-2xl py-1.5 shadow-[0_32px_64px_rgba(0,0,0,0.6)] animate-in fade-in zoom-in-95 duration-200"
          >
            <button
              onClick={(e) => { e.stopPropagation(); setMenuPos(null); onEdit(event); }}
              className="w-full flex items-center gap-3 px-4 py-3 text-[13px] font-bold text-[#8a94a6] hover:text-white hover:bg-white/[0.06] transition-all"
            >
              <EditIcon size={18} className="text-[#5b96f1]" />
              Edit Details
            </button>
            <div className="mx-2 h-px bg-white/5 my-1" />
            <button
              onClick={(e) => { e.stopPropagation(); setMenuPos(null); onRemove(event.id); }}
              className="w-full flex items-center gap-3 px-4 py-3 text-[13px] font-bold text-[#ef4444]/70 hover:text-[#ef4444] hover:bg-[#ef4444]/5 transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">delete</span>
              Delete Event
            </button>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}

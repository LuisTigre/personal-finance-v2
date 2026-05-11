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
  const fmt = (num: number) => formatMoney(num, currencyCode, { minimumFractionDigits: 0, maximumFractionDigits: 0 });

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
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#010810] font-public-sans">
      
      {/* Scrollable Feed Area */}
      <div className="flex-1 overflow-y-auto no-scrollbar pt-6 md:pt-10">
        <div className="px-4 md:px-8 space-y-10 md:space-y-12">

          {/* Summary Card Area */}
          <div className="space-y-4">
            <RecurringSummaryCard
              currencyCode={currencyCode}
              leftToPay={upcoming.reduce((s, e) => s + e.amount, 0)}
              paidSoFar={overdue.reduce((s, e) => s + e.amount, 0)}
            />
            
            {/* Monthly estimate stats */}
            {events.length > 0 && (
              <div className="flex items-center justify-between px-2">
                <div className="flex flex-col">
                  <span className="app-text-label !text-[9px] !text-[#4e617d]">Estimated monthly</span>
                  <span className="app-text-title !text-[18px] text-[#5b96f1]">{fmt(totalPerMonth)}</span>
                </div>
                <div className="flex flex-col text-right">
                  <span className="app-text-label !text-[9px] !text-[#4e617d]">Active events</span>
                  <span className="app-text-title !text-[18px] text-white">{events.filter(e => e.isActive).length}</span>
                </div>
              </div>
            )}
          </div>

          {/* Feed Sections */}
          <div className="space-y-10 pb-32">
            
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

      {/* Floating Action / Bottom Bar */}
      <div className="px-6 md:px-8 pt-6 pb-24 md:pb-6 border-t border-white/[0.05] bg-[#010810]/80 backdrop-blur-xl shrink-0">
        <button
          ref={newBtnRef}
          onClick={() => onNewEvent(newBtnRef.current?.getBoundingClientRect() ?? null)}
          className="w-full flex items-center justify-center gap-2.5 h-12 md:h-11 rounded-xl bg-white/[0.04] border border-dashed border-white/10 text-[13px] font-extrabold text-[#8a94a6] hover:text-[#5b96f1] hover:border-[#5b96f1]/40 hover:bg-[#5b96f1]/5 transition-all group active:scale-[0.98]"
        >
          <span className="material-symbols-outlined text-[20px] group-hover:rotate-90 transition-transform duration-300">add</span>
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
        table-row-condensed !rounded-xl !mb-1.5 !px-3 md:!px-4 !py-3 min-h-[64px]
        ${isSelected ? 'is-selected' : ''}
        ${overdue && !isSelected ? 'border-l-[#ef4444]/40 bg-[#ef4444]/[0.02]' : ''}
      `}
    >
      <div className="flex items-center gap-4 flex-1 min-w-0">
        {/* Date / Status Icon */}
        <div className={`
          flex flex-col items-center justify-center min-w-[44px] px-1 py-1 rounded-lg bg-white/[0.03] border border-white/5
          ${overdue ? 'text-[#ef4444]' : 'text-[#4e617d]'}
        `}>
          <span className="text-[10px] font-extrabold leading-none uppercase tracking-tighter">
            {new Date(event.nextDate + 'T12:00:00').toLocaleDateString('en-US', { month: 'short' })}
          </span>
          <span className="text-[14px] font-black leading-tight">
            {new Date(event.nextDate + 'T12:00:00').getDate()}
          </span>
        </div>

        {/* Brand Icon */}
        <div className="w-10 h-10 md:w-9 md:h-9 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-[20px] md:text-[18px] shrink-0 shadow-inner group-hover:scale-110 transition-transform">
          {event.icon}
        </div>

        {/* Info */}
        <div className="flex flex-col min-w-0">
          <span className="table-text-primary !text-[15px] md:!text-[14px]">{event.name}</span>
          <div className="flex items-center gap-1.5">
            <span className="app-text-label !text-[8px] !tracking-[1px]">
              {FREQ_LABEL[event.frequency] ?? event.frequency}
            </span>
            {event.notes && (
              <>
                <span className="w-0.5 h-0.5 rounded-full bg-white/20" />
                <span className="text-[9px] text-[#4e617d] truncate max-w-[120px]">{event.notes}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right side: Amount + Actions */}
      <div className="flex items-center gap-3 md:gap-5 shrink-0 ml-2">
        <div className="text-right flex flex-col items-end">
          <span className={`table-text-amount !text-[16px] md:!text-[15px] ${isSelected ? 'text-white' : 'text-[#5b96f1]'}`}>
            {fmt(event.amount)}
          </span>
          {overdue && !isSelected && (
            <span className="text-[8px] font-extrabold text-[#ef4444] uppercase tracking-wider animate-pulse">Overdue</span>
          )}
        </div>

        {/* Desktop More Actions */}
        <button
          ref={btnRef}
          onClick={handleMenuOpen}
          className="w-10 h-10 md:w-8 md:h-8 flex items-center justify-center bg-white/[0.05] hover:bg-white/10 rounded-xl transition-all group/more"
        >
          <span className="material-symbols-outlined text-[20px] md:text-[18px] text-[#4e617d] group-hover/more:text-white transition-colors">more_horiz</span>
        </button>
      </div>

      {/* Dropdown Menu */}
      {menuPos && createPortal(
        <>
          <div className="fixed inset-0 z-[299]" onMouseDown={() => setMenuPos(null)} />
          <div
            style={{ top: menuPos.top, right: menuPos.right }}
            className="fixed z-[300] w-48 bg-[#0d1b30]/95 backdrop-blur-xl border border-white/10 rounded-2xl py-1.5 shadow-[0_32px_64px_rgba(0,0,0,0.6)] animate-in fade-in zoom-in-95 duration-200"
          >
            <button
              onClick={(e) => { e.stopPropagation(); setMenuPos(null); onEdit(event); }}
              className="w-full flex items-center gap-3 px-4 py-3 text-[13px] font-bold text-[#8a94a6] hover:text-white hover:bg-white/[0.06] transition-all"
            >
              <span className="material-symbols-outlined text-[18px] text-[#5b96f1]">edit</span>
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

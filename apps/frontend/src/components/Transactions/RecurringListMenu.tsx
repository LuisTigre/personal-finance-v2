import { createPortal } from 'react-dom';
import { useHeaderSetters } from '../../contexts/HeaderActionsContext';

interface RecurringItem {
  id: string;
  name: string;
  secondary: string;
  icon: string;
  iconColor: string;
}

const RECURRING_MOCK: RecurringItem[] = [
  { id: '1', name: 'Banner Life Prem Debit 241219', secondary: 'Brittany Flammer', icon: 'umbrella', iconColor: 'text-[#a855f7]' },
  { id: '2', name: 'Ch Jesuschrist Donation 250107', secondary: 'Xxxxx7644 Flammer Brittany', icon: 'diamond', iconColor: 'text-[#eab308]' },
  { id: '3', name: 'Comcast', secondary: 'Internet & Cable', icon: 'dynamic_feed', iconColor: 'text-[#64748b]' },
  { id: '4', name: 'Dominion Energy Qgc 250103', secondary: 'Brittany Flammer', icon: 'electrical_services', iconColor: 'text-[#334155]' },
  { id: '5', name: 'Mortgage Serv Ct Mtg Paymt', secondary: 'Brittany Flammer', icon: 'domain', iconColor: 'text-[#94a3b8]' },
  { id: '6', name: 'Rockymtn-pacific Power Bill', secondary: '250102 Achpay Wells Fargo', icon: 'bolt', iconColor: 'text-[#334155]' },
  { id: '7', name: 'Venmo', secondary: 'Social Payments', icon: 'universal_currency', iconColor: 'text-[#ef4444]' },
];

export default function RecurringListMenu({ anchorRect }: { anchorRect?: DOMRect | null }) {
  const { setIsRecurringMenuOpen } = useHeaderSetters();

  if (!anchorRect) {
    return null;
  }

  return createPortal(
    <div
      className="fixed w-[400px] bg-dark-neutral-surface border border-dark-neutral-border rounded-[28px] shadow-[0_32px_80px_rgba(0,0,0,0.9)] overflow-hidden z-[1400] animate-in fade-in zoom-in-95 duration-200"
      style={{
        top: anchorRect.bottom + 8,
        left: anchorRect.right - 400,
      }}
    >
      {/* Header */}
      <div className="px-6 py-5 flex items-center justify-between border-b border-white/[0.03]">
        <div className="w-6" /> {/* Spacer */}
        <h3 className="text-[11px] font-extrabold text-[#4e617d] uppercase tracking-[2px]">Recurrings</h3>
        <button 
          onClick={() => setIsRecurringMenuOpen(false)}
          className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-[#4e617d] hover:text-white hover:bg-white/10 transition-all"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>

      <div className="p-2">
        {/* Start New Action */}
        <button className="w-full py-4 text-[14px] font-bold text-[#5b96f1] hover:text-white transition-colors">
          Start a new one
        </button>

        {/* List Content */}
        <div className="space-y-1 max-h-[480px] overflow-y-auto no-scrollbar pb-4 px-4">
          {RECURRING_MOCK.map((item) => (
            <div 
              key={item.id}
              className="group flex flex-col items-center gap-1 py-3 rounded-2xl hover:bg-white/[0.03] cursor-pointer transition-all border border-transparent hover:border-white/5"
            >
              <div className="flex items-center gap-2">
                <span className={`material-symbols-outlined text-[18px] ${item.iconColor}`}>{item.icon}</span>
                <span className="text-[13px] font-bold text-white group-hover:text-[#5b96f1] transition-colors">{item.name}</span>
              </div>
              <span className="text-[11px] font-medium text-[#4e617d]">{item.secondary}</span>
            </div>
          ))}
          {/* Duplicate items to match high-density list in image */}
          {RECURRING_MOCK.slice(0, 3).map((item) => (
            <div 
              key={`${item.id}-dup`}
              className="group flex flex-col items-center gap-1 py-3 rounded-2xl hover:bg-white/[0.03] cursor-pointer transition-all border border-transparent hover:border-white/5"
            >
              <div className="flex items-center gap-2">
                <span className={`material-symbols-outlined text-[18px] ${item.iconColor}`}>{item.icon}</span>
                <span className="text-[13px] font-bold text-white group-hover:text-[#5b96f1] transition-colors">{item.name}</span>
              </div>
              <span className="text-[11px] font-medium text-[#4e617d]">{item.secondary}</span>
            </div>
          ))}
        </div>
      </div>
      
      {/* Visual Fade at Bottom */}
      <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-[#0a1425] to-transparent pointer-events-none" />
    </div>,
    document.body
  );
}

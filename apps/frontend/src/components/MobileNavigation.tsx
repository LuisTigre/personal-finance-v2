import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from './Sidebar';

const MOBILE_ITEMS = [
  ...NAV_ITEMS,
  {
    to: '/settings',
    label: 'Settings',
    end: false,
    icon: <span className="material-symbols-outlined text-[18px]">settings</span>,
  },
];

export default function MobileNavigation() {

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-[90] border-t border-white/[0.08] bg-[#050b14]/95 backdrop-blur-md pb-[max(env(safe-area-inset-bottom),8px)] pt-2">
      <nav className="overflow-x-auto no-scrollbar px-2">
        <div className="flex min-w-max items-center gap-1 snap-x snap-mandatory">
          {MOBILE_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `snap-start flex min-h-[48px] min-w-[88px] flex-col items-center justify-center gap-1 rounded-lg px-2 transition-all ${isActive ? 'bg-[#5b96f1]/20 text-white' : 'text-[#8a94a6] hover:text-white hover:bg-white/[0.05]'}`
              }
            >
              <span className="leading-none">{item.icon}</span>
              <span className="text-[9px] font-semibold tracking-wide leading-none">{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

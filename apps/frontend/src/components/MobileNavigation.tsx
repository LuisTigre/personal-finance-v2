import { NavLink } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import { NAV_ITEMS } from './Sidebar';

const MOBILE_ITEMS = [
  ...NAV_ITEMS,
  {
    to: '/settings',
    label: 'Settings',
    end: false,
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
        <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"/>
      </svg>
    ),
  },
];

export default function MobileNavigation() {
  const location = useLocation();
  const reserveQuickMenuSpace = location.pathname === '/transactions';

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-[90] border-t border-white/[0.08] bg-[#050b14]/95 backdrop-blur-md pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5">
      <nav className={`overflow-x-auto no-scrollbar px-1.5 ${reserveQuickMenuSpace ? 'pr-[74px]' : ''}`}>
        <div className="flex min-w-max items-center gap-0 snap-x snap-mandatory">
          {MOBILE_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `snap-start flex min-h-[44px] min-w-[62px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 transition-all ${isActive ? 'bg-[#5b96f1]/20 text-white' : 'text-[#8a94a6] hover:text-white hover:bg-white/[0.05]'}`
              }
            >
              <span className="leading-none [&_svg]:w-[15px] [&_svg]:h-[15px] [&_.material-symbols-outlined]:text-[15px]">{item.icon}</span>
              <span className="text-[8px] font-medium tracking-[0.02em] leading-none">{shortLabel(item.label)}</span>
            </NavLink>
          ))}
        </div>
      </nav>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-[#050b14] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[#050b14] to-transparent" />
    </div>
  );
}

const SHORT_LABELS: Record<string, string> = {
  Dashboard: 'Home',
  Transactions: 'Activity',
  'Cash flow': 'Cashflow',
  Categories: 'Categs',
  Recurrings: 'Recur',
  Automation: 'Auto',
};

function shortLabel(label: string): string {
  if (SHORT_LABELS[label]) return SHORT_LABELS[label];
  return label.length > 8 ? label.slice(0, 8) : label;
}

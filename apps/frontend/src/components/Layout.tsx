import { useMemo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import Header from './Header';
import Sidebar from './Sidebar';
import MobileNavigation from './MobileNavigation';

export default function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();

  const pageTitle = useMemo(() => {
    switch (location.pathname) {
      case '/':
        return 'Dashboard';
      case '/transactions':
        return 'Transactions';
      case '/goals':
        return 'Goals';
      case '/cashflow':
        return 'Cash flow';
      case '/accounts':
        return 'Accounts';
      case '/categories':
        return 'Categories';
      case '/recurrings':
        return 'Recurrings';
      case '/automation':
        return 'Automation';
      case '/settings':
        return 'Settings';
      default:
        return 'Personal Finance';
    }
  }, [location.pathname]);

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden bg-[#080b14]">
      <div className="hidden md:block">
        <Header />
      </div>

      <div className="md:hidden flex min-h-[56px] items-center justify-between border-b border-white/[0.05] bg-[#050b14] px-3">
        <div className="h-10 w-10" aria-hidden="true" />
        <h1 className="text-[14px] font-bold tracking-wide text-white">{pageTitle}</h1>
        <div className="h-10 w-10" aria-hidden="true" />
      </div>

      <div className="flex flex-1 overflow-hidden min-h-0">
        <div className="hidden md:block">
          <Sidebar />
        </div>
        <main className="flex-1 overflow-hidden flex flex-col text-slate-200">
          {children}
        </main>
      </div>

      <MobileNavigation />
    </div>
  );
}

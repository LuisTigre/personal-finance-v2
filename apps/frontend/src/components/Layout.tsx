import { useMemo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import Header from './Header';
import Sidebar from './Sidebar';
import MobileNavigation from './MobileNavigation';
import { useHeaderActions } from '../contexts/HeaderActionsContext';

export default function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { onAddGoal, onAddAccount, onAddCategory, onAddRecurring } = useHeaderActions();

  // Vixuz routes manage their own header and footer — hide the global mobile bars
  const isVixuzRoute = location.pathname.startsWith('/transactions-v2');

  const pageTitle = useMemo(() => {
    const path = location.pathname;
    if (path === '/transactions' || path.startsWith('/transactions/')) return 'Transactions';
    switch (path) {
      case '/':
        return 'Dashboard';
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

  const actionBtn = useMemo(() => {
    const btnClass = "h-8 w-8 flex items-center justify-center rounded-full bg-white/[0.06] hover:bg-white/10 text-[#8a94a6] hover:text-white transition-colors";
    const icon = <span className="material-symbols-outlined text-[18px]">add</span>;
    switch (location.pathname) {
      case '/goals': return onAddGoal ? <button onClick={onAddGoal} className={btnClass}>{icon}</button> : null;
      case '/accounts': return onAddAccount ? <button onClick={onAddAccount} className={btnClass}>{icon}</button> : null;
      case '/categories': return onAddCategory ? <button onClick={onAddCategory} className={btnClass}>{icon}</button> : null;
      case '/recurrings': return onAddRecurring ? <button onClick={onAddRecurring} className={btnClass}>{icon}</button> : null;
      default: return null;
    }
  }, [location.pathname, onAddGoal, onAddAccount, onAddCategory, onAddRecurring]);

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden bg-[#080b14]">
      <div className="hidden md:block">
        <Header />
      </div>

      {!isVixuzRoute && (
        <div className="md:hidden flex min-h-[56px] items-center justify-between border-b border-white/[0.05] bg-[#050b14] px-3">
          <div className="h-10 w-10 flex items-center" aria-hidden="true" />
          <h1 className="text-[14px] font-bold tracking-wide text-white">{pageTitle}</h1>
          <div className="h-10 w-10 flex items-center justify-end" aria-hidden="true">
            {actionBtn}
          </div>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden min-h-0">
        <div className="hidden md:block">
          <Sidebar />
        </div>
        <main className="flex-1 overflow-hidden flex flex-col text-slate-200">
          {children}
        </main>
      </div>

      {!isVixuzRoute && <MobileNavigation />}
    </div>
  );
}

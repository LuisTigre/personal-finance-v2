import { useMemo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import Header from './Header';
import Sidebar from './Sidebar';
import { VixuzBottomNav, VixuzTopBar } from './Vixuz';
import { useHeaderActions } from '../contexts/HeaderActionsContext';

export default function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { onAddTransaction, onAddGoal, onAddAccount, onAddCategory, onAddRecurring } = useHeaderActions();

  const pageTitle = useMemo(() => {
    const path = location.pathname;
    if (path === '/transactions' || path.startsWith('/transactions/') || path.startsWith('/transactions-v2')) return 'Transactions';
    // A goal opened in its sheet is /goals/<id>: still the Goals page.
    if (path.startsWith('/goals/')) return 'Goals';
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
      case '/prices':
        return 'Prices';
      case '/admin/catalog':
        return 'Admin';
      default:
        return 'Personal Finance';
    }
  }, [location.pathname]);

  // Add (+) action registered by the current page, if any
  const addAction = useMemo(() => {
    if (location.pathname.startsWith('/transactions-v2')) return onAddTransaction;
    if (location.pathname.startsWith('/goals/')) return onAddGoal;
    switch (location.pathname) {
      case '/transactions': return onAddTransaction;
      case '/goals': return onAddGoal;
      case '/accounts': return onAddAccount;
      case '/categories': return onAddCategory;
      case '/recurrings': return onAddRecurring;
      default: return undefined;
    }
  }, [location.pathname, onAddTransaction, onAddGoal, onAddAccount, onAddCategory, onAddRecurring]);

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden bg-[#080b14]">
      <div className="hidden md:block">
        <Header />
      </div>

      <div className="md:hidden">
        <VixuzTopBar title={pageTitle} onAdd={addAction} />
      </div>

      <div className="flex flex-1 overflow-hidden min-h-0">
        <div className="hidden md:block">
          <Sidebar />
        </div>
        <main className="flex-1 overflow-hidden flex flex-col text-slate-200">
          {children}
        </main>
      </div>

      <VixuzBottomNav />
    </div>
  );
}

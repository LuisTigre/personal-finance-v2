import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import Header from './Header';
import Sidebar from './Sidebar';

export default function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const isTransactions = location.pathname === '/transactions';

  return (
    <div className="h-screen w-full flex flex-col overflow-hidden bg-[#080b14]">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className={`flex-1 overflow-hidden flex flex-col text-slate-200 ${isTransactions || location.pathname === '/goals' || location.pathname === '/cashflow' ? '' : 'overflow-y-auto p-8'}`}>
          {children}
        </main>
      </div>
    </div>
  );
}

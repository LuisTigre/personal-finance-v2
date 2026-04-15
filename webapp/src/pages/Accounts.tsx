import { useState } from 'react';
import PanelDivider from '../components/PanelDivider';

// ─── Constants & Types ────────────────────────────────────────────────────────
interface Account {
  id: string;
  name: string;
  balance: number;
  limit?: number;
  utilization?: string;
  dotColor: string;
  icon?: string;
}

const CREDIT_CARDS: Account[] = [
  { id: '1', name: 'Freedom Unlimited®', balance: 849.55, limit: 4000.00, utilization: '21.23%', dotColor: '#007aff' },
  { id: '2', name: 'Freedom Flex®', balance: 41.22, utilization: '0.54%', dotColor: '#007aff' },
  { id: '3', name: 'Sapphire Preferred®', balance: 24.47, utilization: '0.48%', dotColor: '#007aff' },
  { id: '4', name: 'Citi Double Cash® Card', balance: 15.23, utilization: '0.22%', dotColor: '#007aff' },
  { id: '5', name: 'Ink Business Unlimited®', balance: 15.00, utilization: '0.27%', dotColor: '#007aff' },
  { id: '6', name: 'AMEX Gold Card', balance: 11.66, utilization: '0.00%', dotColor: '#3399ff' },
  { id: '7', name: 'Discover it chrome Card', balance: 0.00, utilization: '0.00%', dotColor: '#ff7e33' },
  { id: 'debt-total', name: 'Total Debt', balance: 957.13, utilization: '3.11%', dotColor: '#22c55e' },
];

const DEPOSITORY: Account[] = [
  { id: 'd1', name: 'Emergency Fund', balance: 15527.10, utilization: '0.00%', dotColor: '#5ac8fa' },
];

const RECENT_TRANSACTIONS = [
  { id: 't1', date: 'YESTERDAY', title: 'Chipotle Mexican Grill', amount: -6.57, category: 'Food' },
  { id: 't2', date: 'WED, NOV 5', title: 'Raising Canes', amount: -27.72, category: 'Food' },
  { id: 't3', date: 'WED, NOV 5', title: 'In-n-out Burger', amount: -20.00, category: 'Food' },
  { id: 't4', date: 'WED, NOV 5', title: 'Chipotle Mexican Grill', amount: -23.87, category: 'Food' },
  { id: 't5', date: 'TUE, NOV 4', title: 'Cru-die-tea', amount: -50.00, category: 'Food' },
  { id: 't6', date: 'TUE, NOV 4', title: 'Py *1212*3434', amount: -19.83, category: 'Others' },
  { id: 't7', date: 'TUE, NOV 4', title: 'Bagel And Bagel', amount: -10.33, category: 'Food' },
];

function fmt(num: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionHeader({ label, isOpen, onToggle }: { label: string; isOpen: boolean; onToggle: () => void }) {
  return (
    <button 
      onClick={onToggle}
      className="flex items-center gap-1.5 px-6 py-4 w-full text-left group"
    >
      <span className={`material-symbols-outlined text-[18px] text-[#4e617d] transition-transform duration-200 ${isOpen ? '' : '-rotate-90'}`}>
        expand_more
      </span>
      <span className="text-[13px] font-bold text-[#8a94a6] uppercase tracking-[1px] group-hover:text-white transition-colors">
        {label}
      </span>
    </button>
  );
}

function AccountRow({ account, isSelected, onClick }: { account: Account; isSelected: boolean; onClick: () => void }) {
  return (
    <div 
      onClick={onClick}
      className={`flex items-center justify-between px-6 py-3 cursor-pointer transition-all border-l-2
        ${isSelected ? 'bg-[#5b96f1]/10 border-[#5b96f1]' : 'hover:bg-white/[0.03] border-transparent'}
      `}
    >
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#1e293b] flex items-center justify-center">
            <div className="w-4 h-4 rounded-full border-2 border-white/20" style={{ backgroundColor: account.dotColor }} />
        </div>
        <span className="text-[14px] font-semibold text-white">{account.name}</span>
      </div>
      <div className="flex items-center gap-6">
        <span className="text-[12px] font-bold text-[#22c55e] bg-[#22c55e]/10 px-2 py-0.5 rounded text-right w-16">
          {account.utilization}
        </span>
        <span className="text-[14px] font-bold text-white w-20 text-right">{fmt(account.balance)}</span>
      </div>
    </div>
  );
}

// ─── Data Generation Helpers ──────────────────────────────────────────────────
function generatePoints(count: number, startY: number, variance: number, trend: number = 0) {
  let points = [];
  let curr = startY;
  for (let i = 0; i < count; i++) {
    const x = (i / (count - 1)) * 1000;
    curr += (Math.random() - 0.5) * variance + trend;
    points.push(`${i === 0 ? 'M' : 'L'} ${x} ${curr}`);
  }
  return points.join(' ');
}

// Pre-generated static paths for a "real" look
const ASSETS_LINE = "M 0 160 L 50 159 L 100 161 L 200 159 L 300 160 L 400 161 L 500 158 L 600 160 L 700 161 L 800 160 L 850 60 L 870 60 L 1000 60";
const ASSETS_AREA = ASSETS_LINE + " L 1000 200 L 0 200 Z";

const DEBT_LINE   = "M 0 170 L 100 171 L 200 169 L 300 170 L 400 171 L 500 169 L 600 170 L 700 171 L 800 169 L 900 170 L 1000 171";
const DEBT_AREA   = DEBT_LINE + " L 1000 200 L 0 200 Z";

const DETAIL_LINE = "M 0 40 L 150 40 L 180 160 L 250 158 L 350 159 L 450 158 L 500 150 L 550 120 L 600 100 L 700 95 L 800 80 L 900 60 L 1000 50";
const DETAIL_AREA = DETAIL_LINE + " L 1000 200 L 0 200 Z";

export default function Accounts() {
  const [selectedId, setSelectedId] = useState('1');
  const [isCreditOpen, setIsCreditOpen] = useState(true);
  const [isDepositoryOpen, setIsDepositoryOpen] = useState(true);

  const selectedAccount = CREDIT_CARDS.find(a => a.id === selectedId) || DEPOSITORY[0];

  return (
    <div className="flex flex-1 overflow-hidden font-manrope bg-[#010810]">
      
      {/* ── LEFT PANEL: Feed (50%) ── */}
      <div className="w-1/2 flex flex-col overflow-hidden">
        {/* Header: Search & Filters (Standardized) */}
        <div className="flex-shrink-0 px-6 pt-6 pb-2 border-b border-white/[0.03]">
          <div className="flex items-center justify-between mb-6">
             <h2 className="text-[20px] font-extrabold text-white">Accounts</h2>
             <div className="flex items-center gap-2">
                <button className="px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/5 text-[11px] font-extrabold text-[#486e9e] hover:text-white transition-colors">
                   Refresh
                </button>
                <button className="p-2 rounded-lg bg-white/[0.03] border border-white/5 text-[#486e9e] hover:text-white transition-colors">
                   <span className="material-symbols-outlined text-[18px]">add</span>
                </button>
             </div>
          </div>

          <div className="flex items-center gap-4 mb-4">
             <div className="flex-1 h-10 rounded-xl bg-white/[0.03] border border-white/5 flex items-center px-4 gap-3 focus-within:border-[#5b96f1] transition-all group shadow-inner">
                <span className="material-symbols-outlined text-[18px] text-[#486e9e] group-focus-within:text-[#5b96f1]">search</span>
                <input 
                  type="text" 
                  placeholder="Search accounts..." 
                  className="bg-transparent border-none p-0 flex-1 text-[13px] font-bold text-white placeholder-[#2d3b4f] focus:ring-0"
                />
             </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar">
          {/* Assets vs Debt Chart Card */}
          <div className="px-6 py-6">
            <div className="bg-[#050b14] border border-white/5 rounded-2xl p-6 shadow-2xl">
              <div className="flex justify-center items-start mb-8 relative">
                <div className="flex items-center gap-16">
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1.5 text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px] mb-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#007aff]" /> Assets
                    </div>
                    <div className="text-[28px] font-extrabold text-white tracking-tighter tabular-nums">$123,127</div>
                    <div className="mt-2.5 flex items-center justify-center bg-[#22c55e]/10 h-[22px] px-2.5 rounded-full text-[10px] font-extrabold text-[#22c55e] transition-all hover:bg-[#22c55e]/20 cursor-default">
                      <span className="material-symbols-outlined text-[14px] mr-1">trending_up</span> 906%
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1.5 text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px] mb-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#ff7e33]" /> Debt
                    </div>
                    <div className="text-[28px] font-extrabold text-white tracking-tighter tabular-nums">$957.13</div>
                    <div className="mt-2.5 flex items-center justify-center bg-[#22c55e]/10 h-[22px] px-2.5 rounded-full text-[10px] font-extrabold text-[#22c55e] transition-all hover:bg-[#22c55e]/20 cursor-default">
                      <span className="material-symbols-outlined text-[14px] mr-1">trending_down</span> 61%
                    </div>
                  </div>
                </div>
              </div>

              {/* Asset Chart Simulation */}
              <div className="h-40 relative">
                <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1000 200" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="assetGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#007aff" stopOpacity="0.15" />
                      <stop offset="100%" stopColor="#007aff" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={ASSETS_AREA} fill="url(#assetGrad)" />
                  <path d={ASSETS_LINE} fill="none" stroke="#007aff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d={DEBT_LINE}   fill="none" stroke="#ff7e33" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  
                  <circle cx="1000" cy="60" r="4.5" fill="#010810" stroke="#007aff" strokeWidth="2.5" />
                  <circle cx="1000" cy="171" r="3.5" fill="#ff7e33" stroke="#010810" strokeWidth="2" />
                </svg>
              </div>

              <div className="flex justify-center gap-6 mt-6">
                {['1W', '1M', '3M', 'YTD', '1Y', 'ALL'].map(t => (
                  <button key={t} className={`text-[10px] font-extrabold px-3 py-1 rounded-full border border-transparent transition-all ${t === '1M' ? 'bg-[#1e293b] text-white border-white/5' : 'text-[#4e617d] hover:text-white'}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Account Lists */}
          <div className="pb-32">
            <SectionHeader label="Credit cards" isOpen={isCreditOpen} onToggle={() => setIsCreditOpen(!isCreditOpen)} />
            {isCreditOpen && (
              <div className="pb-4">
                {CREDIT_CARDS.map(acc => (
                  <AccountRow 
                    key={acc.id} 
                    account={acc} 
                    isSelected={selectedId === acc.id}
                    onClick={() => setSelectedId(acc.id)}
                  />
                ))}
              </div>
            )}

            <SectionHeader label="Depository" isOpen={isDepositoryOpen} onToggle={() => setIsDepositoryOpen(!isDepositoryOpen)} />
            {isDepositoryOpen && (
              <div className="pb-10">
                {DEPOSITORY.map(acc => (
                  <AccountRow 
                    key={acc.id} 
                    account={acc} 
                    isSelected={selectedId === acc.id}
                    onClick={() => setSelectedId(acc.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <PanelDivider />

      {/* ── RIGHT PANEL: Detail (flex-1) ── */}
      <div className="flex-1 flex flex-col overflow-y-auto no-scrollbar bg-[#020914]/30">
        
        {/* Account Detail Content */}
        <div className="px-12 py-12 flex flex-col gap-14">
          <div className="flex justify-between items-start">
             <div className="space-y-6">
                <div className="flex items-center gap-5">
                   <div className="w-14 h-14 rounded-2xl bg-[#007aff] flex items-center justify-center text-white shadow-lg shadow-[#007aff]/20">
                      <span className="material-symbols-outlined text-[32px]">credit_card</span>
                   </div>
                   <h2 className="text-[36px] font-extrabold text-white tracking-tighter leading-none">{selectedAccount.name}</h2>
                </div>
             </div>

             <div className="text-right">
                <p className="text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[2px] mb-2">Current Balance</p>
                <h4 className="text-[38px] font-extrabold text-white tracking-tighter leading-none">{fmt(selectedAccount.balance)}</h4>
                {selectedAccount.limit && (
                   <p className="text-[14px] font-bold text-[#8a94a6] mt-2">Available: {fmt(selectedAccount.limit - selectedAccount.balance)}</p>
                )}
             </div>
          </div>

          <div className="h-px bg-white/[0.03]" />

          {/* Individual Account Chart */}
          <div className="relative">
             <div className="flex justify-between items-center mb-10">
                <div className="flex items-center gap-2">
                   <span className="w-2 h-2 rounded-full bg-[#facc15]" />
                   <span className="text-[11px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">Balance History</span>
                </div>
                <div className="flex gap-2">
                   {['1W', '1M', '3M', 'YTD', '1Y'].map(t => (
                      <button key={t} className={`text-[10px] font-extrabold px-3 py-1 rounded-lg border border-white/5 transition-all ${t === '1M' ? 'bg-[#1e293b] text-white' : 'text-[#4e617d] hover:text-white'}`}>
                         {t}
                      </button>
                   ))}
                </div>
             </div>
             
             <div className="h-44 relative border-b border-white/[0.03] pb-8 px-1">
                <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1000 200" preserveAspectRatio="none">
                   <defs>
                     <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
                       <stop offset="0%" stopColor="#eab308" />
                       <stop offset="20%" stopColor="#22c55e" />
                       <stop offset="100%" stopColor="#22c55e" />
                     </linearGradient>
                     <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                       <stop offset="0%" stopColor="#22c55e" stopOpacity="0.2" />
                       <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
                     </linearGradient>
                   </defs>
                   <path d={DETAIL_AREA} fill="url(#areaGrad)" />
                   <path d={DETAIL_LINE} fill="none" stroke="url(#lineGrad)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                   <circle cx="1000" cy="50" r="5" fill="#010810" stroke="#facc15" strokeWidth="3" />
                </svg>
             </div>
          </div>

          <div className="h-px bg-white/[0.03]" />

          {/* Recent Transactions */}
          <section className="pb-20">
             <div className="flex justify-between items-center mb-8">
                <h4 className="text-[18px] font-extrabold text-white">Recent Transactions</h4>
                <button className="text-[13px] font-bold text-[#5b96f1] hover:text-white transition-colors">View statements</button>
             </div>

             <div className="space-y-1">
                {RECENT_TRANSACTIONS.map(t => (
                   <div key={t.id} className="group flex items-center justify-between px-6 py-5 rounded-2xl bg-[#080b14] border border-[#1e293b] hover:border-white/20 transition-all cursor-pointer">
                      <div className="flex items-center gap-6">
                         <div className="w-5 h-5 rounded border border-white/10 flex items-center justify-center text-transparent group-hover:border-[#5b96f1] group-hover:text-[#5b96f1] transition-all">
                            <span className="material-symbols-outlined text-[16px] font-bold">check</span>
                         </div>
                         <div>
                            <p className="text-[15px] font-bold text-white group-hover:text-[#5b96f1]">{t.title}</p>
                            <div className="flex items-center gap-2 mt-1">
                               <p className="text-[12px] font-bold text-[#486e9e]">{t.date}</p>
                               <span className="w-1 h-1 rounded-full bg-white/10" />
                               <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#5b96f1]/10 border border-[#5b96f1]/20 text-[9px] font-extrabold text-[#5b96f1] uppercase tracking-[0.5px]">
                                  {t.category}
                               </div>
                            </div>
                         </div>
                      </div>
                      <p className={`text-[16px] font-extrabold tabular-nums ${t.amount > 0 ? 'text-[#22c55e]' : 'text-white'}`}>
                         {t.amount > 0 ? '+' : ''}{fmt(t.amount)}
                      </p>
                   </div>
                ))}
             </div>
          </section>
        </div>
      </div>
    </div>
  );
}

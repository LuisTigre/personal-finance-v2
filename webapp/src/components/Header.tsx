import { useLocation } from 'react-router-dom';
import { useHeaderActions } from '../contexts/HeaderActionsContext';
import PanelDivider from './PanelDivider';

// ── Reusable icon button ──────────────────────────────────────────────────────
function IconBtn({ icon, label, onClick }: { icon: string; label?: string; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className="flex items-center gap-1.5 h-7 px-2 rounded-md text-[#8a94a6] hover:text-white hover:bg-white/[0.06] transition-all text-[13px] font-semibold"
    >
      <span className="material-symbols-outlined text-[16px]">{icon}</span>
      {label && <span>{label}</span>}
    </button>
  );
}

function VDivider() {
  return <div className="w-px h-4 bg-[#1e293b] mx-1 flex-shrink-0" />;
}

export default function Header() {
  const location = useLocation();
  const { onAddGoal, onEditCategory, isCategoryEditing } = useHeaderActions();

  const path = location.pathname;
  const isTransactions = path === '/transactions';
  const isGoals        = path === '/goals';
  const isCashFlow     = path === '/cashflow';
  const isAccounts     = path === '/accounts';
  const isCategories   = path === '/categories';
  const isRecurring    = path === '/recurrings';
  const isSplitPage    = isTransactions || isGoals || isAccounts || isCategories || isRecurring;

  return (
    <header className="app-header w-full flex-shrink-0 flex items-center z-50 text-white">
      <div className="flex h-full w-full">

        {/* ── Sidebar-aligned: refresh · ← · → ── */}
        <div className="w-64 flex-shrink-0 flex items-center justify-end px-3 border-r border-[#1e293b]">
          <div className="flex items-center gap-0.5">
            <IconBtn icon="refresh"       />
            <IconBtn icon="arrow_back"    />
            <IconBtn icon="arrow_forward" />
          </div>
        </div>

        {/* ── Main content area ── */}
        <div className="flex-1 flex items-stretch min-w-0">
          
          {/* LEFT BUCKET (w-1/2 or full width if no divider) */}
          <div className={`${isSplitPage ? 'w-1/2' : 'flex-1'} flex items-center px-6`}>
            
            {/* Dashboard Title */}


            {/* Cash Flow Header */}
            {isCashFlow && (
              <div className="flex items-center gap-4">
                <span className="text-[14px] font-bold text-white whitespace-nowrap">Cash flow</span>
                <div className="flex items-center gap-1 bg-[#1e293b]/30 rounded-lg p-0.5">
                  <button className="px-3 py-1 rounded-md bg-[#1e293b] text-[12px] font-bold">Year to date</button>
                  <button className="px-3 py-1 rounded-md text-[12px] font-bold text-[#8a94a6] hover:text-white transition-colors">Jan 1, 2025 - Nov 7, 2025</button>
                </div>
                <span className="text-[12px] text-[#4e617d] font-bold">compared to</span>
                <div className="bg-[#1e293b]/30 rounded-lg px-3 py-1 text-[12px] font-bold cursor-pointer hover:bg-[#1e293b]/50 transition-colors">
                  Previous period
                </div>
              </div>
            )}

            {/* Categories Header (Left Side) */}
            {isCategories && (
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-bold text-white tracking-tight">Categories</span>
                <button className="flex items-center gap-1.5 h-7 px-3 rounded-md bg-white/[0.06] hover:bg-white/10 text-[12px] font-bold text-[#8a94a6] hover:text-white transition-all">
                  <span className="material-symbols-outlined text-[16px]">rebase_edit</span>
                  Rebalance
                </button>
                <button className="w-7 h-7 flex items-center justify-center bg-white/[0.06] hover:bg-white/10 rounded-md transition-colors">
                  <span className="material-symbols-outlined text-[16px] text-[#8a94a6]">add</span>
                </button>
              </div>
            )}

            {isRecurring && (
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-bold text-white tracking-tight">Recurrings</span>
                <button className="w-7 h-7 flex items-center justify-center bg-white/[0.06] hover:bg-white/10 rounded-md transition-colors">
                  <span className="material-symbols-outlined text-[16px] text-[#8a94a6]">add</span>
                </button>
              </div>
            )}

            {/* Accounts Header (Left Side) */}
            {isAccounts && (
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-bold text-white tracking-tight">Accounts</span>
                <button className="w-5 h-5 flex items-center justify-center bg-white/[0.06] hover:bg-white/10 rounded-md transition-colors">
                  <span className="material-symbols-outlined text-[14px] text-[#8a94a6]">add</span>
                </button>
              </div>
            )}

            {/* Goals Header (Left Side) */}
            {isGoals && (
              <div className="flex items-center gap-3">
                <span className="text-[14px] font-bold text-white">Goals</span>
                <button
                  onClick={onAddGoal}
                  className="flex items-center gap-1 text-[13px] text-[#8a94a6] hover:text-white transition-colors font-medium"
                >
                  <span className="material-symbols-outlined text-[15px]">add</span>
                  Add a goal
                </button>
              </div>
            )}

            {/* Transactions Header (Left Side tools) */}
            {isTransactions && (
              <div className="flex items-center gap-0.5">
                <div className="flex items-center gap-2 mr-2">
                  <div className="w-[18px] h-[18px] border border-[#4e617d] rounded-[3px] flex items-center justify-center flex-shrink-0">
                    <span className="material-symbols-outlined text-[12px] text-[#8a94a6]">table_rows</span>
                  </div>
                  <span className="text-[14px] font-bold text-white whitespace-nowrap">All transactions</span>
                </div>

                <VDivider />
                <IconBtn icon="filter_list" label="Filter" />
                <IconBtn icon="sort"        label="Sort" />
                <VDivider />
                <IconBtn icon="search"  />
                <IconBtn icon="add"     />
                <IconBtn icon="download" />
              </div>
            )}
          </div>

          {/* THE AUTOMATED DIVIDER (only for split pages) */}
          {isSplitPage && <PanelDivider />}

          {/* VIRTUAL DIVIDER (Mirrors PanelDivider for pixel-perfect 50/50 split) */}
          {isSplitPage && <div className="w-px bg-white/[0.04] flex-shrink-0" />}

          {/* RIGHT BUCKET (flex-1) */}
          {isSplitPage && (
            <div className="flex-1 flex items-center px-6">
              {/* Categories Header (Right Side) */}
              {isCategories && (
                <div className="flex items-center justify-end w-full gap-2">
                   <button 
                     onClick={onEditCategory}
                     className="flex items-center gap-1.5 h-7 px-3 rounded-md border border-white/10 text-[12px] font-bold text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all"
                   >
                      <span className="material-symbols-outlined text-[16px]">{isCategoryEditing ? 'save_alt' : 'edit'}</span>
                      {isCategoryEditing ? 'Save Budget' : 'Edit Budget'}
                   </button>
                   
                   {isCategoryEditing ? (
                     <button className="w-7 h-7 flex items-center justify-center rounded-md border border-white/10 text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all">
                       <span className="material-symbols-outlined text-[16px]">more_horiz</span>
                     </button>
                   ) : (
                     <button className="flex items-center gap-1.5 h-7 px-3 rounded-md border border-white/10 text-[12px] font-bold text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all">
                        <span className="material-symbols-outlined text-[16px]">info</span>
                        Turn Off Budgeting
                     </button>
                   )}
                </div>
              )}

              {/* Accounts Header (Right Side) */}
              {isAccounts && (
                <div className="flex items-center justify-between w-full">
                  <span className="text-[14px] font-bold text-white">Credit Card</span>
                  <div className="flex items-center gap-1.5">
                    <button className="flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-white/10 text-[12px] font-bold text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all">
                      <span className="material-symbols-outlined text-[16px]">settings</span>
                      Manage connection
                    </button>
                    <IconBtn icon="more_horiz" />
                  </div>
                </div>
              )}

              {/* Recurring Header (Right Side) */}
              {isRecurring && (
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-bold text-white">Bi-Weekly recurring</span>
                  </div>
                  <button className="w-7 h-7 flex items-center justify-center bg-white/[0.06] hover:bg-white/10 rounded-md transition-colors">
                    <span className="material-symbols-outlined text-[16px] text-[#8a94a6]">more_horiz</span>
                  </button>
                </div>
              )}

              {/* Transactions Header (Right Side tools) */}
              {isTransactions && (
                <div className="flex items-center justify-between w-full">
                  <span className="text-[14px] font-extrabold text-white whitespace-nowrap">
                    Regular transaction
                  </span>
                  <div className="flex items-center gap-2">
                    <button className="flex items-center gap-2 px-3 h-8 rounded-lg bg-[#0a1425] border border-white/5 text-[12px] font-bold text-[#8a94a6] hover:text-white transition-all shadow-sm">
                      <span className="material-symbols-outlined text-[16px]">call_split</span>
                      <span>Split</span>
                    </button>
                    <button className="flex items-center gap-2 px-3 h-8 rounded-lg bg-[#0a1425] border border-white/5 text-[12px] font-bold text-[#8a94a6] hover:text-white transition-all shadow-sm">
                      <span className="material-symbols-outlined text-[16px]">cached</span>
                      <span>Recurring</span>
                    </button>
                    <button className="w-8 h-8 rounded-lg bg-[#0a1425] border border-white/5 flex items-center justify-center text-[#8a94a6] hover:text-white transition-all shadow-sm">
                      <span className="material-symbols-outlined text-[18px]">more_horiz</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Right toolset for Cash Flow */}
          {isCashFlow && (
            <div className="flex items-center gap-3 px-6 ml-auto">
              <span className="text-[12px] text-[#8a94a6] font-bold">Show excluded spend</span>
              <div className="w-8 h-4 bg-[#1e293b] rounded-full relative cursor-pointer">
                <div className="absolute left-1 top-1 w-2 h-2 bg-white rounded-full translate-x-4 transition-all" />
              </div>
            </div>
          )}

        </div>
      </div>
    </header>
  );
}

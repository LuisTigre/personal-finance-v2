import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useHeaderActions, useHeaderSetters } from '../contexts/HeaderActionsContext';
import { useSidebar } from '../contexts/SidebarContext';
import PanelDivider from './PanelDivider';
import FilterMenu from './Transactions/FilterMenu';
import SectionHeader from './SectionHeader';
import TransactionMoreMenu from './Transactions/TransactionMoreMenu';

// ── Reusable icon button ──────────────────────────────────────────────────────
function IconBtn({ icon, label, onClick, isActive }: { icon: string; label?: string; onClick?: () => void; isActive?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`flex items-center rounded-md transition-all app-text-data ${label ? 'gap-1.5 h-7 px-2' : 'h-8 w-8 justify-center'} ${isActive ? 'text-white bg-white/[0.1]' : '!text-[#8a94a6] hover:text-white hover:bg-white/[0.06]'}`}
    >
      <span className="material-symbols-outlined text-[16px] leading-none block">{icon}</span>
      {label && <span>{label}</span>}
    </button>
  );
}

function VDivider() {
  return <div className="w-px h-5 bg-[#1e293b] mx-1 flex-shrink-0" />;
}

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();

  const handleRefresh = () => {
    window.location.reload();
  };

  const handleBack = () => {
    window.history.back();
  };

  const handleForward = () => {
    window.history.forward();
  };

  const { 
    onAddGoal, 
    onEditGoal,
    onDeleteGoal,
    onAddAccount,
    onEditCategory, 
    onDeleteCategory,
    onAddCategory, 
    onAddTransaction, 
    onRebalance, 
    onAddFilter,
    onSearch,
    onSplitTransaction,
    onScanReceipt,
    onDeleteTransaction,
    onTransactionsViewModeChange,
    transactionsViewMode,
    handleRecurringClick,
    handleReviewClick,
    isReviewed,
    onEditRecurring,
    onRemoveRecurring,
    onAddRecurring,
    recurringHeaderTitle,
    isSplitMenuOpen,
    isRecurringMenuOpen,
    isMoreMenuOpen,
    isCategoryEditing
  } = useHeaderActions();
  
  const {
    setOnOpenFilterMenu,
    setOnSearch,
    setIsSplitMenuOpen,
    setIsMoreMenuOpen,
    setIsRecurringMenuOpen
  } = useHeaderSetters();

  const { isCollapsed, toggleSidebar } = useSidebar();
  
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const [isRecurringMoreMenuOpen, setIsRecurringMoreMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const filterBtnRef = useRef<HTMLDivElement>(null);
  const addBtnRef = useRef<HTMLDivElement>(null);
  const splitBtnRef = useRef<HTMLButtonElement>(null);
  const recurringBtnRef = useRef<HTMLButtonElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);

  // Register commands to open menu/search from other components
  useEffect(() => {
    setOnOpenFilterMenu(() => setIsFilterMenuOpen(true));
    return () => setOnOpenFilterMenu(undefined);
  }, [setOnOpenFilterMenu]);

  useEffect(() => {
    setOnSearch(() => setIsSearchOpen(true));
    return () => setOnSearch(undefined);
  }, [setOnSearch]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!isAddMenuOpen) return;
      const target = event.target as Node;
      if (addBtnRef.current && !addBtnRef.current.contains(target)) {
        setIsAddMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [isAddMenuOpen]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchQuery(val);
    onSearch?.(val);
  };

  const path = location.pathname;
  const isTransactions = path === '/transactions' || path.startsWith('/transactions/');
  const isGoals        = path === '/goals';
  const isCashFlow     = path === '/cashflow';
  const isAccounts     = path === '/accounts';
  const isCategories   = path === '/categories';
  const isRecurring    = path === '/recurrings';
  const isSettings     = path === '/settings';
  const isDashboard    = path === '/';
  const isSplitPage    = isTransactions || isGoals || isAccounts || isCategories || isRecurring;
  const isItemMode = transactionsViewMode === 'item';

  const cashflowPeriodOrder = ['ytd', '1m', '3m', '1y', 'all'] as const;
  const compareOrder = ['previous-period', 'previous-year'] as const;
  const searchParams = new URLSearchParams(location.search);
  const cashflowPeriod = (searchParams.get('period') as (typeof cashflowPeriodOrder)[number]) || 'ytd';
  const cashflowCompare = (searchParams.get('compare') as (typeof compareOrder)[number]) || 'previous-period';

  const setCashflowParams = (next: { period?: (typeof cashflowPeriodOrder)[number]; compare?: (typeof compareOrder)[number] }) => {
    const params = new URLSearchParams(location.search);
    if (next.period) params.set('period', next.period);
    if (next.compare) params.set('compare', next.compare);
    navigate({ pathname: '/cashflow', search: params.toString() ? `?${params.toString()}` : '' }, { replace: true });
  };

  const cycleCashflowPeriod = () => {
    const currentIdx = cashflowPeriodOrder.indexOf(cashflowPeriod);
    const next = cashflowPeriodOrder[(currentIdx + 1) % cashflowPeriodOrder.length];
    setCashflowParams({ period: next });
  };

  const cycleCashflowCompare = () => {
    const currentIdx = compareOrder.indexOf(cashflowCompare);
    const next = compareOrder[(currentIdx + 1) % compareOrder.length];
    setCashflowParams({ compare: next });
  };

  const cashflowPeriodLabel = cashflowPeriod === 'ytd'
    ? 'Year to date'
    : cashflowPeriod === '1m'
      ? '1 month'
      : cashflowPeriod === '3m'
        ? '3 months'
        : cashflowPeriod === '1y'
          ? '1 year'
          : 'All time';

  const cashflowCompareLabel = cashflowCompare === 'previous-year' ? 'Previous year' : 'Previous period';

  const cashflowRangeLabel = (() => {
    const now = new Date();
    const start = new Date(now);

    if (cashflowPeriod === 'ytd') {
      start.setMonth(0, 1);
    } else if (cashflowPeriod === '1m') {
      start.setMonth(now.getMonth() - 1);
    } else if (cashflowPeriod === '3m') {
      start.setMonth(now.getMonth() - 3);
    } else if (cashflowPeriod === '1y') {
      start.setFullYear(now.getFullYear() - 1);
    } else {
      return 'All available data';
    }

    const fmt = (d: Date) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(d);
    return `${fmt(start)} - ${fmt(now)}`;
  })();

  return (
    <header className="app-header relative overflow-visible w-full flex-shrink-0 flex items-center z-50 text-white">
      <div className="flex h-full w-full">

        {/* ── Sidebar-aligned: toggle · refresh · ← · → ── */}
        <div className={`flex-shrink-0 flex items-center border-r border-[#1e293b] transition-all duration-300 ${isCollapsed ? 'w-[68px] justify-center px-0' : 'w-64 justify-between px-3'}`}>
          <div className={`flex items-center gap-0.5 ${isCollapsed ? 'flex-col gap-2' : ''}`}>
            <IconBtn icon="menu" onClick={toggleSidebar} />
            {!isCollapsed && (
              <>
                <VDivider />
                <IconBtn icon="refresh" onClick={handleRefresh} />
              </>
            )}
          </div>
          {!isCollapsed && (
            <div className="flex items-center gap-0.5">
              <IconBtn icon="arrow_back" onClick={handleBack} />
              <IconBtn icon="arrow_forward" onClick={handleForward} />
            </div>
          )}
        </div>

        {/* ── Main content area ── */}
        <div className="flex-1 flex items-stretch min-w-0 overflow-visible">
          
          {/* LEFT BUCKET (w-1/2 or full width if no divider) */}
          <div className={`${isSplitPage ? 'flex-1 md:w-1/2' : 'flex-1'} flex flex-col justify-center`}>
            
            {/* Dashboard Header */}
            {isDashboard && (
              <SectionHeader 
                title="Dashboard"
                showBorder={false}
              />
            )}

            {/* Cash Flow Header */}
            {isCashFlow && (
              <SectionHeader 
                title="Cash flow"
                actions={
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1 bg-[#1e293b]/30 rounded-lg p-0.5">
                      <button
                        onClick={cycleCashflowPeriod}
                        className="px-3 py-1 rounded-md bg-[#1e293b] app-text-label"
                      >
                        {cashflowPeriodLabel}
                      </button>
                      <button
                        onClick={cycleCashflowPeriod}
                        className="px-3 py-1 rounded-md app-text-label !text-[#8a94a6] hover:text-white transition-colors"
                      >
                        {cashflowRangeLabel}
                      </button>
                    </div>
                    <span className="app-text-label !text-[#4e617d]">compared to</span>
                    <button
                      onClick={cycleCashflowCompare}
                      className="bg-[#1e293b]/30 rounded-lg px-3 py-1 app-text-label cursor-pointer hover:bg-[#1e293b]/50 transition-colors"
                    >
                      {cashflowCompareLabel}
                    </button>
                  </div>
                }
                showBorder={false}
              />
            )}

            {/* Categories Header (Left Side) */}
            {isCategories && (
              <SectionHeader 
                title="Categories"
                actions={
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={onRebalance}
                      className="flex items-center gap-1.5 h-7 px-3 rounded-md bg-white/[0.06] hover:bg-white/10 text-[12px] font-bold text-[#8a94a6] hover:text-white transition-all"
                    >
                      <span className="material-symbols-outlined text-[16px]">rebase_edit</span>
                      Rebalance
                    </button>
                    <button 
                      onClick={onAddCategory}
                      className="w-7 h-7 flex items-center justify-center bg-white/[0.06] hover:bg-white/10 rounded-md transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px] text-[#8a94a6]">add</span>
                    </button>
                  </div>
                }
                showBorder={false}
              />
            )}

            {isRecurring && (
              <SectionHeader 
                title="Recurrings"
                actions={
                  <button
                    onClick={() => onAddRecurring?.()}
                    className="w-5 h-5 flex items-center justify-center bg-white/[0.06] hover:bg-white/10 rounded-md transition-colors">
                    <span className="material-symbols-outlined text-[16px] text-[#8a94a6]">add</span>
                  </button>
                }
                showBorder={false}
              />
            )}

            {isAccounts && (
              <SectionHeader 
                title="Accounts"
                actions={
                  <button
                    onClick={onAddAccount}
                    className="w-5 h-5 flex items-center justify-center bg-white/[0.06] hover:bg-white/10 rounded-md transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px] text-[#8a94a6]">add</span>
                  </button>
                }
                showBorder={false}
              />
            )}

            {isGoals && (
              <SectionHeader 
                title="Goals"
                actions={
                  <button
                    onClick={onAddGoal}
                    className="flex items-center gap-1 app-text-data !text-[#8a94a6] hover:text-white transition-colors"
                  >
                    <span className="material-symbols-outlined text-[15px]">add</span>
                    Add a goal
                  </button>
                }
                showBorder={false}
              />
            )}

            {isSettings && (
              <SectionHeader
                title="Settings"
                showBorder={false}
              />
            )}

            {/* Transactions Header (Left Side tools) */}
            {isTransactions && (
              <SectionHeader 
                title="All transactions"
                icon={
                  <div className="w-[18px] h-[18px] border border-[#4e617d] rounded-[3px] flex items-center justify-center">
                    <span className="material-symbols-outlined text-[12px] text-[#8a94a6]">table_rows</span>
                  </div>
                }
                actions={
                  <div className="flex items-center h-8 gap-0.5">
                    {onTransactionsViewModeChange && (
                      <div className="hidden md:flex items-center gap-1.5 rounded-md bg-[#0a1425] border border-white/5 px-1.5 h-7 shadow-sm mr-0.5 shrink-0">
                        <button
                          onClick={() => onTransactionsViewModeChange('transaction')}
                          className={`h-5 inline-flex items-center text-[9px] font-semibold tracking-[0.2px] leading-none transition-colors ${!isItemMode ? 'text-white' : 'text-[#8a94a6] hover:text-white'}`}
                        >
                          Transaction
                        </button>
                        <button
                          onClick={() => onTransactionsViewModeChange(isItemMode ? 'transaction' : 'item')}
                          aria-label="Toggle transaction and item view"
                          className="relative w-10 h-5 rounded-full bg-[#111f36] border border-white/10 shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)] transition-colors shrink-0"
                        >
                          <span
                            className="absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-[#d7e6ff] border border-[#b4c9ee] shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-center"
                            style={{ transform: isItemMode ? 'translateX(20px)' : 'translateX(0)' }}
                          >
                            <span className="text-[10px] leading-none text-[#6a7d9f]">{isItemMode ? '✓' : '×'}</span>
                          </span>
                        </button>
                        <button
                          onClick={() => onTransactionsViewModeChange('item')}
                          className={`h-5 inline-flex items-center text-[9px] font-semibold tracking-[0.2px] leading-none transition-colors ${isItemMode ? 'text-white' : 'text-[#8a94a6] hover:text-white'}`}
                        >
                          Item
                        </button>
                      </div>
                    )}
                    <VDivider />
                    <div className="relative" ref={filterBtnRef}>
                      <IconBtn 
                        icon="filter_list" 
                        isActive={isFilterMenuOpen}
                        onClick={() => setIsFilterMenuOpen(!isFilterMenuOpen)}
                      />
                      {isFilterMenuOpen && (
                        <FilterMenu 
                          onClose={() => setIsFilterMenuOpen(false)} 
                          onSelect={onAddFilter}
                          anchorRef={filterBtnRef} 
                        />
                      )}
                    </div>
                    <VDivider />
                    
                    {/* Interactive Search Tool */}
                    <div className={`flex items-center transition-all duration-300 ${isSearchOpen ? 'w-48 px-2 bg-white/[0.04] rounded-lg' : 'w-8'}`}>
                      <button 
                        onClick={() => {
                          setIsSearchOpen(!isSearchOpen);
                          if (!isSearchOpen === false) {
                            setSearchQuery('');
                            onSearch?.('');
                          }
                        }}
                        className={`h-8 w-8 inline-flex items-center justify-center rounded-md transition-colors ${isSearchOpen ? 'text-[#5b96f1]' : 'text-[#8a94a6] hover:text-white'}`}
                      >
                         <span className="material-symbols-outlined text-[18px] leading-none block">search</span>
                      </button>
                      {isSearchOpen && (
                        <input 
                          autoFocus
                          type="text"
                          value={searchQuery}
                          onChange={handleSearchChange}
                          placeholder="Search..."
                          className="bg-transparent border-none outline-none text-[12px] text-white w-full px-1 py-1"
                        />
                      )}
                    </div>

                    <div className="relative" ref={addBtnRef}>
                      <IconBtn
                        icon="add"
                        onClick={() => setIsAddMenuOpen((prev) => !prev)}
                        isActive={isAddMenuOpen}
                      />
                      {isAddMenuOpen && (
                        <div className="absolute top-[calc(100%+8px)] right-0 w-44 bg-[#0a1425] border border-white/10 rounded-xl shadow-[0_12px_36px_rgba(0,0,0,0.7)] overflow-hidden z-[1200]">
                          <button
                            onClick={() => {
                              onAddTransaction?.();
                              setIsAddMenuOpen(false);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-2 text-[12px] font-semibold text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-colors"
                          >
                            <span className="material-symbols-outlined text-[16px] leading-none">add</span>
                            <span>Add transaction</span>
                          </button>
                          <button
                            onClick={() => {
                              onScanReceipt?.();
                              setIsAddMenuOpen(false);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-2 text-[12px] font-semibold text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-colors border-t border-white/[0.04]"
                          >
                            <span className="material-symbols-outlined text-[16px] leading-none">photo_camera</span>
                            <span>Scan receipt</span>
                          </button>
                        </div>
                      )}
                    </div>
                    <div>
                      <IconBtn icon="download" />
                    </div>
                  </div>
                }
                showBorder={false}
              />
            )}
          </div>

          {/* THE AUTOMATED DIVIDER (only for split pages) */}
          {isSplitPage && <PanelDivider className="hidden md:block" />}

          {/* RIGHT BUCKET (flex-1) */}
          {isSplitPage && (
            <div className="hidden md:flex flex-1 flex-col justify-center">
              {/* Categories Header (Right Side) */}
              {isCategories && (
                <SectionHeader 
                  actions={
                    <div className="flex items-center gap-2">
                        <button 
                          onClick={onEditCategory}
                          className="flex items-center gap-1.5 h-7 px-3 rounded-md border border-white/10 app-text-data !text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all"
                        >
                           <span className="material-symbols-outlined text-[16px]">{isCategoryEditing ? 'save_alt' : 'edit'}</span>
                           {isCategoryEditing ? 'Save Budget' : 'Budget'}
                        </button>

                          {onDeleteCategory && (
                            <button
                              onClick={onDeleteCategory}
                              className="flex items-center gap-1.5 h-7 px-3 rounded-md border border-white/10 app-text-data !text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all"
                            >
                              <span className="material-symbols-outlined text-[16px]">delete</span>
                              Delete Category
                            </button>
                          )}
                        
                        {isCategoryEditing ? (
                          <button className="w-7 h-7 flex items-center justify-center rounded-md border border-white/10 text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all">
                            <span className="material-symbols-outlined text-[16px]">more_horiz</span>
                          </button>
                        ) : (
                          <button className="flex items-center gap-1.5 h-7 px-3 rounded-md border border-white/10 app-text-data !text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all">
                             <span className="material-symbols-outlined text-[16px]">info</span>
                             Turn Off Budgeting
                          </button>
                        )}
                    </div>
                  }
                  showBorder={false}
                />
              )}

              {/* Accounts Header (Right Side) */}
              {isAccounts && (
                <SectionHeader 
                  title="Credit Card"
                  actions={
                    <div className="flex items-center gap-1.5">
                      <button className="flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-white/10 app-text-data !text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all">
                        <span className="material-symbols-outlined text-[16px]">settings</span>
                        Manage connection
                      </button>
                      <IconBtn icon="more_horiz" />
                    </div>
                  }
                  showBorder={false}
                />
              )}

              {/* Recurring Header (Right Side) */}
              {isRecurring && (
                <SectionHeader 
                  title={recurringHeaderTitle || 'Recurring event'}
                  actions={
                    <div className="relative">
                      <button
                        onClick={() => setIsRecurringMoreMenuOpen(p => !p)}
                        className="w-7 h-7 flex items-center justify-center bg-white/[0.06] hover:bg-white/10 rounded-md transition-colors"
                      >
                        <span className="material-symbols-outlined text-[16px] text-[#8a94a6]">more_horiz</span>
                      </button>
                      {isRecurringMoreMenuOpen && (
                        <>
                          <div className="fixed inset-0 z-[199]" onClick={() => setIsRecurringMoreMenuOpen(false)} />
                          <div className="absolute right-0 top-9 z-[200] w-36 bg-[#0d1b30] border border-white/10 rounded-xl py-1 shadow-xl">
                            <button
                              onClick={() => { setIsRecurringMoreMenuOpen(false); onEditRecurring?.(); }}
                              disabled={!onEditRecurring}
                              className="w-full flex items-center gap-2 px-3 py-2 text-[12px] font-semibold text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              <span className="material-symbols-outlined text-[14px]">edit</span>
                              Edit
                            </button>
                            <button
                              onClick={() => { setIsRecurringMoreMenuOpen(false); onRemoveRecurring?.(); }}
                              disabled={!onRemoveRecurring}
                              className="w-full flex items-center gap-2 px-3 py-2 text-[12px] font-semibold text-red-400/70 hover:text-red-400 hover:bg-red-400/5 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              <span className="material-symbols-outlined text-[14px]">delete</span>
                              Remove
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  }
                  showBorder={false}
                />
              )}

              {/* Transactions Header (Right Side tools) */}
              {isTransactions && (
                <SectionHeader 
                  title="Regular transaction"
                  actions={
                    <div className="flex items-center gap-2">
                        {isReviewed === false && (
                          <button 
                            onClick={() => handleReviewClick?.()}
                            className="flex items-center gap-2 px-3 h-8 rounded-lg bg-[#0a1425] border border-white/5 app-text-data !text-[#8a94a6] hover:text-white transition-all shadow-sm"
                          >
                             <span className="material-symbols-outlined text-[16px]">verified</span>
                             <span>Review</span>
                          </button>
                        )}
                        <div className="relative">
                          <button 
                            ref={splitBtnRef}
                            onClick={() => {
                              setIsSplitMenuOpen(!isSplitMenuOpen);
                              setIsRecurringMenuOpen(false);
                              setIsMoreMenuOpen(false);
                            }}
                            className={`flex items-center gap-2 px-3 h-8 rounded-lg bg-[#0a1425] border border-white/5 app-text-data !text-[#8a94a6] hover:text-white transition-all shadow-sm ${isSplitMenuOpen ? 'text-white border-[#5b96f1]/30 bg-[#5b96f1]/5' : ''}`}
                          >
                            <span className="material-symbols-outlined text-[16px]">call_split</span>
                            <span>Split</span>
                          </button>
                          {isSplitMenuOpen && (
                            <TransactionMoreMenu 
                              type="split" 
                              onClose={() => setIsSplitMenuOpen(false)}
                              anchorRect={splitBtnRef.current?.getBoundingClientRect() ?? null}
                              onSplitEvenly={() => onSplitTransaction?.('even')}
                              onCustomSplit={() => onSplitTransaction?.('custom')}
                            />
                          )}
                        </div>

                        {/* Recurring Action Trigger */}
                        <div className="relative">
                          <button 
                            ref={recurringBtnRef}
                            data-recurring-trigger="true"
                            onClick={() => {
                              setIsSplitMenuOpen(false);
                              setIsMoreMenuOpen(false);
                              const anchorRect = recurringBtnRef.current?.getBoundingClientRect() ?? null;
                              handleRecurringClick?.(anchorRect);
                              window.dispatchEvent(new CustomEvent('pf:open-recurring', { detail: { anchorRect } }));
                            }}
                            className="flex items-center gap-2 px-3 h-8 rounded-lg bg-[#0a1425] border border-white/5 app-text-data !text-[#8a94a6] hover:text-white transition-all shadow-sm"
                          >
                            <span className="material-symbols-outlined text-[16px]">cached</span>
                            <span>Recurring</span>
                          </button>
                        </div>

                        <div className="relative">
                           <button 
                             ref={moreBtnRef}
                             onClick={() => {
                               setIsMoreMenuOpen(!isMoreMenuOpen);
                               setIsSplitMenuOpen(false);
                               setIsRecurringMenuOpen(false);
                             }}
                             className={`w-8 h-8 rounded-lg bg-[#0a1425] border border-white/5 flex items-center justify-center text-[#8a94a6] hover:text-white transition-all shadow-sm ${isMoreMenuOpen ? 'text-white border-[#5b96f1]/30 bg-[#5b96f1]/5' : ''}`}
                           >
                             <span className="material-symbols-outlined text-[18px]">more_horiz</span>
                           </button>
                           {isMoreMenuOpen && (
                             <TransactionMoreMenu 
                               type="more" 
                               onClose={() => setIsMoreMenuOpen(false)}
                               anchorRect={moreBtnRef.current?.getBoundingClientRect() ?? null}
                               onDelete={onDeleteTransaction}
                             />
                           )}
                        </div>
                    </div>
                  }
                  showBorder={false}
                />
              )}

              {/* Goals Header (Right Side actions) */}
              {isGoals && (onEditGoal || onDeleteGoal) && (
                <SectionHeader 
                  actions={
                    <div className="flex items-center gap-2">
                      {onEditGoal && (
                        <button
                          onClick={onEditGoal}
                          className="flex items-center gap-1.5 h-7 px-3 rounded-md border border-white/10 app-text-data !text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all"
                        >
                          <span className="material-symbols-outlined text-[16px]">edit</span>
                          Edit
                        </button>
                      )}
                      {onDeleteGoal && (
                        <button
                          onClick={onDeleteGoal}
                          className="flex items-center gap-1.5 h-7 px-3 rounded-md border border-white/10 app-text-data !text-[#8a94a6] hover:text-white hover:bg-white/[0.05] transition-all"
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                          Delete
                        </button>
                      )}
                    </div>
                  }
                  showBorder={false}
                />
              )}
            </div>
          )}

        </div>
      </div>
    </header>
  );
}

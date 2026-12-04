import { useState, useRef, useEffect } from 'react';
import type { SyntheticEvent } from 'react';
import type { TransactionGroup, Transaction } from '../../data/transactions';
import TransactionRow, { type TransactionRowItem } from './TransactionRow';
import { TransactionRowLayout } from './TransactionRowLayout';
import { useTags } from '../../contexts/TagsContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { CATEGORIES, CategoryPicker } from './CategoryPicker';
import { resolveCategoryVisual } from '../../lib/categoryColor';
import { CategoryChip } from './CategoryChip';
import { TagPicker } from './TagPicker';
import { GoalPicker } from './GoalPicker';
import FilterBar from './FilterBar';
import FilterMenu from './FilterMenu';
import { getNumericAmount, splitCurrencyParts, shortenAccountLabel } from '../../lib/transactions';
import { useCurrency } from '../../hooks/useCurrency';
import { useHeaderActions } from '../../contexts/HeaderActionsContext';

interface Filter {
  id: string;
  label: string;
  type: string;
}

interface Props {
  groups: TransactionGroup[];
  viewMode?: 'transaction' | 'item';
  loading?: boolean;
  error?: string | null;
  activeId: string | null;
  selectedIds: Set<string>;
  onSelect: (id: string) => void;
  onOpen?: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onSelectAll: (toggle: boolean) => void;
  onBulkCategoryChange: (category: string, emoji: string, cls: string, categoryId?: string) => void;
  bulkCategorySaving?: boolean;
  onBulkTagToggle: (tagId: string) => void;
  onBulkClearTags: () => void;
  onBulkGoalChange: (goalId: string | undefined) => void;
  onBulkSetReviewed: () => void;
  onBulkDelete: () => void;
  onBulkRecurringToggle: () => void;
  bulkRecurringMode: 'set' | 'unset';
  activeFilters?: Filter[];
  onRemoveFilter?: (id: string) => void;
  onAddFilterClick?: () => void;
  onCategoryChange?: (id: string, category: string, categoryEmoji: string, categoryClass: string, categoryId?: string) => void;
  onTagsChange?: (id: string, tagIds: string[]) => void;
  onItemSelect?: (parentTx: Transaction, item: TransactionRowItem) => void;
  activeItemId?: string | null;
  sortConfig?: { key: 'date' | 'amount'; direction: 'asc' | 'desc'; label: string } | null;
  onRemoveSort?: () => void;
  hideMobileSummary?: boolean;
  suppressFeedStates?: boolean;
  onAddTransactionClick?: () => void;
  onEmptyAreaTap?: () => void;
  onSplitEvenly?: (id: string) => void;
  onUploadReceipt?: (id: string) => void;
  onRefresh?: () => void;
  syncing?: boolean;
}

export default function TransactionFeed({ 
  groups, 
  viewMode = 'transaction',
  loading = false,
  error = null,
  activeId, 
  selectedIds,
  onSelect, 
  onOpen,
  onToggleSelect,
  onSelectAll,
  onBulkCategoryChange,
  bulkCategorySaving = false,
  onBulkTagToggle,
  onBulkClearTags,
  onBulkGoalChange,
  onBulkSetReviewed,
  onBulkDelete,
  onBulkRecurringToggle,
  bulkRecurringMode,
  activeFilters = [], 
  onRemoveFilter = () => {},
  onAddFilterClick = () => {},
  onCategoryChange,
  onTagsChange,
  onItemSelect,
  activeItemId = null,
  sortConfig,
  onRemoveSort,
  hideMobileSummary = false,
  suppressFeedStates = false,
  onAddTransactionClick,
  onEmptyAreaTap,
  onSplitEvenly,
  onUploadReceipt,
  onRefresh,
  syncing = false,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const [canScroll, setCanScroll] = useState(false);
  const scrollTimeout = useRef<NodeJS.Timeout | null>(null);
  const { currencyCode } = useCurrency();
  
  const [bulkPickerOpen, setBulkPickerOpen] = useState(false);
  const [bulkTagPickerOpen, setBulkTagPickerOpen] = useState(false);
  const [bulkGoalPickerOpen, setBulkGoalPickerOpen] = useState(false);
  const [bulkAnchorRect, setBulkAnchorRect] = useState<DOMRect | null>(null);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [splitMenuOpen, setSplitMenuOpen] = useState(false);
  const selectedTransactionId = selectedIds.size === 1 ? selectedIds.values().next().value : undefined;

  useEffect(() => {
    if (!selectedTransactionId) {
      setSplitMenuOpen(false);
    }
  }, [selectedTransactionId]);

  const bulkCategoryRef = useRef<HTMLDivElement>(null);
  const bulkTagRef = useRef<HTMLDivElement>(null);
  const bulkGoalRef = useRef<HTMLDivElement>(null);

  const handleToggleBulkPicker = () => {
    if (bulkCategoryRef.current) {
      setBulkAnchorRect(bulkCategoryRef.current.getBoundingClientRect());
    }
    setBulkPickerOpen(!bulkPickerOpen);
  };

  const handleToggleBulkTagPicker = () => {
    if (bulkTagRef.current) {
      setBulkAnchorRect(bulkTagRef.current.getBoundingClientRect());
    }
    setBulkTagPickerOpen(!bulkTagPickerOpen);
  };

  const handleToggleBulkGoalPicker = () => {
    if (bulkGoalRef.current) {
      setBulkAnchorRect(bulkGoalRef.current.getBoundingClientRect());
    }
    setBulkGoalPickerOpen(!bulkGoalPickerOpen);
  };

  const isItemMode = viewMode === 'item';
  const hasNoRows = groups.length === 0;
  const showCenteredAddButton = hasNoRows && !isItemMode && (!!suppressFeedStates || (!loading && !error));
  const totalRows = groups.reduce((count, group) => count + group.items.length, 0);
  const hasDataButNoScroll = totalRows > 0 && !canScroll;
  const showTapHintInEmptyArea = !isItemMode && hasDataButNoScroll;
  const allVisibleIds = groups.flatMap(g => g.items.map(i => i.id));
  const isAllSelected = allVisibleIds.length > 0 && allVisibleIds.every(id => selectedIds.has(id));

  // Sync scroll indicator
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const refreshCanScroll = () => {
      setCanScroll(el.scrollHeight > el.clientHeight + 1);
    };

    const handleScroll = () => {
      refreshCanScroll();
      const scrollRange = el.scrollHeight - el.clientHeight;
      if (scrollRange > 0) {
        setScrollProgress(el.scrollTop / scrollRange);
      }
      setIsScrolling(true);
      if (scrollTimeout.current) clearTimeout(scrollTimeout.current);
      scrollTimeout.current = setTimeout(() => {
        setIsScrolling(false);
      }, 1000);
    };

    refreshCanScroll();
    el.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', refreshCanScroll);
    return () => {
      el.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', refreshCanScroll);
      if (scrollTimeout.current) clearTimeout(scrollTimeout.current);
    };
  }, [groups]);

  // Calculate dynamic stats; transfers are neutral and should not inflate spent.
  const allTxs = groups.flatMap(g => g.items);
  const statsCurrency = currencyCode;
  const totalIncome = allTxs.reduce((sum, tx) => sum + (tx.type === 'INCOME' ? getNumericAmount(tx) : 0), 0);
  const totalSpent = allTxs.reduce((sum, tx) => sum + (tx.type === 'EXPENSE' ? getNumericAmount(tx) : 0), 0);
  const balance = totalIncome - totalSpent;

  return (
    <div className="flex flex-col w-full h-full overflow-hidden bg-[#010810]/50 relative">
      <MobileSearchBar
        onAddFilterClick={onAddFilterClick}
        isOpen={isMobileFilterOpen}
        setIsOpen={setIsMobileFilterOpen}
      />
      <FilterBar 
        activeFilters={activeFilters} 
        onRemove={onRemoveFilter}
        onAddClick={() => {
          // Open mobile menu when on small screens, fall back to desktop opener otherwise
          if (typeof window !== 'undefined' && window.innerWidth < 768) {
            setIsMobileFilterOpen(true);
          } else {
            onAddFilterClick();
          }
        }}
        sortConfig={sortConfig}
        onRemoveSort={onRemoveSort}
      />

      {onRefresh && (
        <div className="flex items-center justify-end px-3 py-2 border-b border-white/[0.06] bg-[#07111d]">
          <button
            type="button"
            onClick={onRefresh}
            disabled={syncing || loading}
            aria-label="Sync now"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[#7faef7] bg-[#1d4f9a] text-white text-[12px] font-bold tracking-[0.2px] shadow-[0_4px_12px_rgba(23,66,130,0.45)] disabled:opacity-60"
          >
            <span className={`material-symbols-outlined text-[16px] leading-none ${syncing || loading ? 'animate-spin' : ''}`}>sync</span>
            Sync now
          </button>
        </div>
      )}

      {/* ── Transitioning Scroll Indicator (Visible ONLY on Action) ── */}
      <div className="absolute top-[56px] bottom-[116px] right-0 w-px z-[100] pointer-events-none">
        <div
          className={`absolute right-0 w-[4px] h-12 bg-[#334155] rounded-full translate-x-1/2 transition-all duration-500 shadow-[0_0_8px_rgba(0,0,0,0.5)] ${isScrolling ? 'opacity-70 scale-x-100' : 'opacity-0 scale-x-50'}`}
          style={{
            top: `${scrollProgress * 100}%`,
            marginTop: scrollProgress > 0.5 ? '-48px' : '0px'
          }}
        />
      </div>


      {/* ── Scrollable List ── */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto no-scrollbar relative flex flex-col"
      >
        {/* ── Master Select Header ── */}
        <TransactionRowLayout
          variant="header"
          onClick={() => onSelectAll(!isAllSelected)}
          leading={
            <div className={`w-4 h-4 rounded flex-shrink-0 flex items-center justify-center transition-all ${isAllSelected ? 'bg-[#5b96f1] border-[#5b96f1] text-white' : 'border border-[#1e293b] text-transparent group-hover:border-[#5b96f1]/50'}`}>
              <span className="material-symbols-outlined text-[9px] md:text-[12px] font-bold">check</span>
            </div>
          }
          merchant={
            <span className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Master selection</span>
          }
          tags={
            <span className="text-[8px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">Tags</span>
          }
          category={
            <span className="text-[8px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">Category</span>
          }
          amount={
            <span className="text-[8px] font-extrabold text-[#486e9e] uppercase tracking-[1px]">Amount</span>
          }
        />

        {!suppressFeedStates && !loading && !error && hasNoRows && (
          <FeedState
            title="No transactions found"
            body="This workspace has no transactions to display yet."
          />
        )}

        {!suppressFeedStates && loading && (
          <FeedState
            title="Loading transactions"
            body="Fetching live transactions for the current workspace."
          />
        )}

        {!suppressFeedStates && !loading && error && (
          <FeedState
            title="Transactions unavailable"
            body={error}
          />
        )}

        {showCenteredAddButton && (
          <div className="md:hidden absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
            <button
              type="button"
              onClick={onAddTransactionClick}
              aria-label="Add transaction"
              className="pointer-events-auto h-12 w-12 rounded-full border border-[#8fb8ff66] bg-[linear-gradient(180deg,#2e5ea7_0%,#244d8a_100%)] text-white shadow-[0_12px_28px_rgba(23,66,130,0.42)] active:scale-95 transition-transform"
            >
              <span className="material-symbols-outlined text-[22px] leading-none">add</span>
            </button>
          </div>
        )}

        {!loading && !error && !isItemMode && groups.map((group) => (
          <div key={group.dateLabel}>
            <DateGroupHeader label={group.dateLabel} />

            <div className="px-0">
              {group.items.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  isActive={tx.id === activeId}
                  isSelected={selectedIds.has(tx.id)}
                  onSelect={onSelect}
                  onOpen={onOpen}
                  onToggleSelect={onToggleSelect}
                  onCategoryChange={onCategoryChange}
                  onTagsChange={(id, tags) => onTagsChange?.(id, tags)}
                  onItemSelect={onItemSelect}
                  activeItemId={activeItemId}
                  tagsInteractive={false}
                />
              ))}
            </div>
          </div>
        ))}

        {!loading && !error && isItemMode && (
          <div className="flex flex-col">
            {groups.map((group) => (
              <div key={group.dateLabel}>
                <DateGroupHeader label={group.dateLabel} />
                {group.items.map((tx) => (
                  <ItemViewRow
                    key={tx.id}
                    tx={tx}
                    isActive={tx.id === activeId}
                    isSelected={selectedIds.has(tx.id)}
                    onSelect={onSelect}
                    onOpen={onOpen}
                    onToggleSelect={onToggleSelect}
                    onCategoryChange={onCategoryChange}
                    onTagsChange={onTagsChange}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={onEmptyAreaTap}
          aria-label="Show table controls"
          className={`md:hidden mt-auto flex-1 min-h-32 w-full ${showTapHintInEmptyArea ? 'flex items-center justify-center' : ''}`}
        >
          {showTapHintInEmptyArea && (
            <div className="flex items-center justify-center gap-2 text-white/35">
              <span className="w-8 h-1 rounded-full bg-white/15" />
              <span className="text-[10px] font-semibold tracking-wide uppercase">Tap to add</span>
            </div>
          )}
        </button>
      </div>

      {/* ── Bottom Section: Floating Toolbar & Summary ── */}
      <div className="flex-shrink-0 relative">
        {/* Floating Toolbar */}
        {selectedIds.size > 0 && (
          <div className="fixed md:absolute inset-x-0 md:inset-x-auto md:left-3 md:right-3 bottom-0 md:bottom-auto md:-top-10 z-[100] flex justify-center pointer-events-none">
            <div className="pointer-events-auto relative w-full md:w-auto flex flex-col md:flex-row items-stretch md:items-center gap-1.5 px-3 md:px-2 pt-2 md:pt-1 pb-3 md:pb-1 rounded-t-2xl md:rounded-lg bg-[#0a1425] border-t md:border border-[#1e293b] shadow-[0_16px_48px_rgba(0,0,0,0.8)] animate-in fade-in slide-in-from-bottom-3 duration-500 max-w-full">
              {splitMenuOpen && selectedTransactionId && (
                <div className="md:hidden absolute bottom-[calc(100%+8px)] left-0 right-0 z-[120] overflow-hidden rounded-2xl border border-white/10 bg-[#0a1425] shadow-[0_12px_48px_rgba(0,0,0,0.8)]">
                  <button
                    type="button"
                    onClick={() => {
                      setSplitMenuOpen(false);
                      onSplitEvenly?.(selectedTransactionId);
                    }}
                    className="flex h-12 w-full items-center gap-3 px-4 text-left text-[14px] font-semibold text-white hover:bg-white/[0.05]"
                  >
                    <span className="material-symbols-outlined text-[18px] text-[#8fb6ee]">call_split</span>
                    split evenly
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSplitMenuOpen(false);
                      onUploadReceipt?.(selectedTransactionId);
                    }}
                    className="flex h-12 w-full items-center gap-3 border-t border-white/[0.06] px-4 text-left text-[14px] font-semibold text-white hover:bg-white/[0.05]"
                  >
                    <span className="material-symbols-outlined text-[18px] text-[#8fb6ee]">photo_camera</span>
                    carregar fatura
                  </button>
                </div>
              )}
              <div className="md:hidden flex justify-center pb-1">
                <div className="w-9 h-1 rounded-full bg-white/20" />
              </div>
              <div className="flex items-center justify-between gap-2 pr-0 md:pr-1.5 pb-1 md:pb-0 border-b md:border-b-0 md:border-r border-white/5">
                <div className="flex items-center gap-1">
                  <div className="w-2.5 h-2.5 rounded-[3px] bg-[#5b96f1] flex items-center justify-center">
                    <span className="material-symbols-outlined leading-none text-white font-bold" style={{ fontSize: '8px' }}>check</span>
                  </div>
                  <span className="text-[10px] font-bold text-white whitespace-nowrap">{selectedIds.size} selected</span>
                </div>
                <button
                  onClick={() => onSelectAll(false)}
                  className="w-8 h-8 rounded-full border border-white/10 bg-white/[0.03] text-white/60 hover:text-white hover:bg-white/[0.08] transition-all flex items-center justify-center"
                  title="Clear selection"
                >
                  <span className="material-symbols-outlined text-[16px] leading-none">close</span>
                </button>
              </div>
              <div className="grid grid-cols-3 md:flex md:items-center gap-2 md:gap-0.5 relative w-full md:w-auto">
                <div className="order-3 md:hidden">
                  <BulkAction
                    icon="call_split"
                    label="Split"
                    onClick={selectedTransactionId ? () => setSplitMenuOpen((open) => !open) : undefined}
                  />
                </div>
                <div className="order-3 md:order-none md:hidden">
                  <BulkAction
                    icon="article"
                    label="Edit details"
                    onClick={selectedIds.size === 1 ? () => {
                      const id = selectedIds.values().next().value;
                      if (id) onOpen?.(id);
                    } : undefined}
                  />
                </div>
                <div className="relative order-2 md:order-none" ref={bulkCategoryRef}>
                  <BulkAction 
                    icon={bulkCategorySaving ? 'progress_activity' : 'pie_chart'}
                    label={bulkCategorySaving ? 'Saving…' : 'Category'}
                    onClick={bulkCategorySaving ? undefined : handleToggleBulkPicker}
                  />
                  {bulkPickerOpen && (
                     <CategoryPicker
                       anchorRect={bulkAnchorRect}
                       onSelect={(label, emoji, cls, categoryId) => {
                         onBulkCategoryChange(label, emoji, cls, categoryId);
                         setBulkPickerOpen(false);
                       }}
                       onClose={() => setBulkPickerOpen(false)}
                     />
                  )}
                </div>
                <div className={`relative order-7 md:order-none ${isItemMode ? '' : 'md:hidden'}`} ref={bulkTagRef}>
                    <BulkAction 
                      icon="sell" 
                      label="Tags" 
                      onClick={handleToggleBulkTagPicker}
                    />
                    {bulkTagPickerOpen && (() => {
                      const selectedTxs = groups.flatMap(g => g.items).filter(t => selectedIds.has(t.id));
                      const allTagIds = new Set((selectedTxs.flatMap(t => t.tagIds || [])).filter((id): id is string => !!id));
                      const sharedTagIds = Array.from(allTagIds).filter(tagId => 
                        selectedTxs.every(t => (t.tagIds || []).includes(tagId))
                      );
                      const partialTagIds = Array.from(allTagIds).filter(tagId => 
                        !sharedTagIds.includes(tagId)
                      );

                      return (
                        <TagPicker
                          anchorRect={bulkAnchorRect}
                          selectedTagIds={sharedTagIds}
                          partialTagIds={partialTagIds}
                          onToggle={(tagId) => onBulkTagToggle(tagId)}
                          onClearAll={() => { onBulkClearTags(); setBulkTagPickerOpen(false); }}
                          onClose={() => setBulkTagPickerOpen(false)}
                        />
                      );
                    })()}
                  </div>
                <div className="relative order-5 md:order-none" ref={bulkGoalRef}>
                  <BulkAction 
                    icon="flag" 
                    label="Goal" 
                    onClick={handleToggleBulkGoalPicker}
                  />
                  {bulkGoalPickerOpen && (() => {
                    const selectedTxs = groups.flatMap(g => g.items).filter(t => selectedIds.has(t.id));
                    const firstGoalId = selectedTxs.find(t => t.goalId)?.goalId;
                    const allHaveSameGoal = selectedTxs.length > 0 && selectedTxs.every(t => t.goalId === firstGoalId);

                    return (
                      <GoalPicker
                        anchorRect={bulkAnchorRect}
                        selectedGoalId={allHaveSameGoal ? firstGoalId : undefined}
                        onSelect={(goalId) => { onBulkGoalChange(goalId); setBulkGoalPickerOpen(false); }}
                        onClose={() => setBulkGoalPickerOpen(false)}
                      />
                    );
                  })()}
                </div>
                <div className="order-4 md:order-none">
                  <BulkAction
                    icon="check_circle"
                    label="Mark Reviewed"
                    onClick={onBulkSetReviewed}
                  />
                </div>
                <div className="order-1 md:order-none">
                  <BulkAction
                    icon="cached"
                    label={bulkRecurringMode === 'unset' ? 'Unset Recurring' : 'Set Recurring'}
                    onClick={onBulkRecurringToggle}
                  />
                </div>
                <div className="order-6 md:order-none">
                  <BulkAction
                    icon="delete"
                    label="Delete Selected"
                    onClick={onBulkDelete}
                    variant="danger"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Stats Summary Area */}
        <div className="flex items-center justify-around px-8 pt-2 pb-1 bg-[#010810]/80 backdrop-blur-xl border-t border-white/[0.03] shadow-[0_-20px_40px_rgba(0,0,0,0.7)]">
          <Stat label="Total Income" amount={totalIncome} currency={statsCurrency} color="text-[#22c55e]" />
          <div className="w-px h-6 bg-white/[0.03]" />
          <Stat label="Total Spent" amount={totalSpent} currency={statsCurrency} color="text-[#ef4444]" />
          <div className="w-px h-6 bg-white/[0.03]" />
          <Stat 
            label={balance >= 0 ? "Net Gain" : "Over Budget"} 
            amount={Math.abs(balance)}
            currency={statsCurrency}
            color={balance >= 0 ? "text-[#5b96f1]" : "text-[#ef4444]"} 
          />
        </div>
      </div>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function MobileSearchBar({
  onAddFilterClick,
  isOpen,
  setIsOpen,
}: {
  onAddFilterClick: () => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}) {
  const { onSearch, onAddFilter } = useHeaderActions();
  const [value, setValue] = useState('');

  const handleFilterClick = () => {
    // Prefer local menu so it anchors next to the mobile bar.
    if (onAddFilter) {
      setIsOpen(!isOpen);
    } else {
      onAddFilterClick();
    }
  };

  return (
    <div className="md:hidden relative z-30 flex items-center gap-2 px-3 h-12 border-b border-white/[0.04] bg-[#0a1425]/80 backdrop-blur">
      <span className="material-symbols-outlined text-[20px] text-[#486e9e] shrink-0">search</span>
      <input
        type="text"
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          setValue(v);
          onSearch?.(v);
        }}
        placeholder="Search"
        className="flex-1 bg-transparent border-none outline-none text-[14px] text-white placeholder:text-[#486e9e] text-center"
      />
      <div className="relative shrink-0">
        <button
          onClick={handleFilterClick}
          className={`w-8 h-8 flex items-center justify-center rounded-md transition-colors ${isOpen ? 'text-[#5b96f1] bg-white/[0.06]' : 'text-[#486e9e] hover:text-white hover:bg-white/[0.04]'}`}
          title="Filters"
        >
          <span className="material-symbols-outlined text-[20px]">tune</span>
        </button>
        {isOpen && onAddFilter && (
          <div className="absolute top-full right-0 mt-1 z-[1000] w-[min(15rem,calc(100vw-1.5rem))]">
            <FilterMenu
              onClose={() => setIsOpen(false)}
              onSelect={(f) => {
                onAddFilter(f);
                setIsOpen(false);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function DateGroupHeader({ label }: { label: string }) {
  const ignore = (event: SyntheticEvent) => {
    event.stopPropagation();
  };

  return (
    <div
      className="table-header-condensed select-none max-md:pointer-events-auto max-md:pb-3"
      onPointerDown={ignore}
      onPointerMove={ignore}
      onPointerUp={ignore}
      onPointerCancel={ignore}
      onClick={ignore}
      onContextMenu={ignore}
    >
      <span className="table-text-header pointer-events-none">{label}</span>
    </div>
  );
}

function BulkAction({ icon, label, onClick, variant = 'default' }: { icon: string; label: string; onClick?: () => void; variant?: 'default' | 'danger' }) {
  const isDanger = variant === 'danger';
  const baseClasses = isDanger
    ? (onClick
        ? 'bg-[#ef4444]/10 hover:bg-[#ef4444]/20 hover:-translate-y-0.5 text-[#ef4444] border-[#ef4444]/30'
        : 'bg-[#ef4444]/5 opacity-60 text-[#ef4444] border-[#ef4444]/20')
    : (onClick
        ? 'bg-white/[0.05] hover:bg-white/[0.1] hover:-translate-y-0.5 text-white border-white/5'
        : 'bg-white/[0.03] opacity-60 text-white border-white/5');
  return (
    <button 
      onClick={onClick}
      className={`w-full md:w-auto flex items-center justify-center md:justify-start gap-1.5 px-2.5 md:px-1.5 h-9 md:h-[22px] rounded-lg md:rounded-md border text-[11px] md:text-[9px] font-bold whitespace-nowrap transition-all ${baseClasses}`}
    >
      <span className={`material-symbols-outlined leading-none ${isDanger ? 'text-[#ef4444]' : 'text-[#486e9e]'}`} style={{ fontSize: '14px' }}>{icon}</span>
      {label}
    </button>
  );
}

function Stat({ label, amount, currency, color }: { label: string; amount: number; currency: string; color: string }) {
  const { symbol, number } = splitCurrencyParts(amount, currency, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return (
    <div className="flex flex-col items-center gap-0.5">
      <div className={`text-[clamp(0.75rem,1.6vw,1rem)] font-extrabold tabular-nums tracking-tight flex items-baseline gap-[0.2em] ${color}`}>
        <span className="text-[0.7em] opacity-60">{symbol}</span>
        <span>{number}</span>
      </div>
      <div className="text-[clamp(0.4375rem,0.75vw,0.5rem)] font-extrabold text-[#486e9e] uppercase tracking-[0.11em]">
        {label}
      </div>
    </div>
  );
}

function FeedState({ title, body }: { title: string; body: string }) {
  return (
    <div className="px-8 py-16 text-center">
      <div className="mx-auto max-w-sm rounded-2xl border border-white/[0.05] bg-white/[0.02] px-6 py-8">
        <div className="text-[13px] font-extrabold uppercase tracking-[1.8px] text-white">
          {title}
        </div>
        <div className="mt-3 text-[11px] font-semibold leading-5 text-[#486e9e]">
          {body}
        </div>
      </div>
    </div>
  );
}

function ItemViewRow({
  tx, isActive, isSelected, onSelect, onOpen, onToggleSelect, onCategoryChange, onTagsChange
}: {
  tx: Transaction;
  isActive: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onOpen?: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onCategoryChange?: (id: string, category: string, categoryEmoji: string, categoryClass: string, categoryId?: string) => void;
  onTagsChange?: (id: string, tagIds: string[]) => void;
}) {
  const { getTagById } = useTags();
  const { currentEnvironment } = useEnvironment();
  const baseCurrency = currentEnvironment?.baseCurrency || 'PLN';
  const [pickerOpen, setPickerOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const catRef = useRef<HTMLButtonElement>(null);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);
  const [tagAnchorRect, setTagAnchorRect] = useState<DOMRect | null>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const detailsPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);
  const isTouchRef = useRef(false);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const pressMovedRef = useRef(false);
  const categoryVisual = resolveCategoryVisual(tx.categoryClass);

  const handleOpenCatPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window !== 'undefined' && window.innerWidth < 768) return;
    if (catRef.current) setAnchorRect(catRef.current.getBoundingClientRect());
    setPickerOpen(true);
  };

  const handleOpenTagPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window !== 'undefined' && window.innerWidth < 768) return;
    if (tagRef.current) setTagAnchorRect(tagRef.current.getBoundingClientRect());
    setTagPickerOpen(true);
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (detailsPressTimerRef.current) {
      clearTimeout(detailsPressTimerRef.current);
      detailsPressTimerRef.current = null;
    }
  };

  const cancelPress = () => {
    clearLongPress();
    pressOriginRef.current = null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isTouchRef.current = e.pointerType === 'touch' || e.pointerType === 'pen';
    
    // 75ms opens the options menu. Holding about 1s opens the transaction.
    // Moving the finger cancels both, so a scroll is not a press.
    longPressTriggeredRef.current = false;
    pressMovedRef.current = false;
    clearLongPress();
    pressOriginRef.current = { x: e.clientX, y: e.clientY };
    
    if (isTouchRef.current) {
      if (!isSelected) {
        longPressTimerRef.current = setTimeout(() => {
          longPressTriggeredRef.current = true;
          onSelect?.(tx.id);
        }, 75);
      }
      detailsPressTimerRef.current = setTimeout(() => {
        longPressTriggeredRef.current = true;
        onOpen?.(tx.id);
      }, 1000);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isTouchRef.current || !pressOriginRef.current) return;
    const dx = e.clientX - pressOriginRef.current.x;
    const dy = e.clientY - pressOriginRef.current.y;
    if (dx * dx + dy * dy > 100) {
      pressMovedRef.current = true;
      clearLongPress();
    }
  };

  const handlePointerUp = () => {
    const moved = pressMovedRef.current;
    clearLongPress();
    pressOriginRef.current = null;
    
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }

    if (moved) {
      return;
    }

    // Touch never opens details from a tap. A short touch on a
    // selected row closes the menu; an unselected row ignores it.
    if (isTouchRef.current) {
      if (isSelected) onToggleSelect(tx.id);
      return;
    }

    // pointerup detail is always 0 on desktop, so a click-count check never opens.
    onOpen?.(tx.id);
    onSelect?.(tx.id);
  };

  return (
    <TransactionRowLayout
      variant="row"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={cancelPress}
      onPointerCancel={cancelPress}
      className={`${isActive ? 'bg-[#5b96f1]/10' : ''} ${isSelected ? 'is-selected' : ''} max-md:!grid-cols-[calc(50%-5px)_minmax(0,1fr)_minmax(0,1fr)_5.5rem]`}
      leading={
        <div
          onClick={(e) => {
            e.stopPropagation();
            if (typeof window !== 'undefined' && window.innerWidth < 768) return;
            onToggleSelect(tx.id);
          }}
          className={`w-3 h-3 md:w-4 md:h-4 rounded flex-shrink-0 flex items-center justify-center transition-all ${isSelected ? 'bg-[#5b96f1] border-[#5b96f1] text-white' : 'border border-[#1e293b] text-transparent group-hover:border-[#5b96f1]/50'}`}
        >
          <span className="material-symbols-outlined text-[0.5625em] md:text-[0.75em] font-bold">check</span>
        </div>
      }
      merchant={
        <div className="w-full">
          <div className="flex flex-col justify-center gap-[2px]">
            <p className="table-text-primary truncate font-bold text-[0.6875em]">
              {tx.description || tx.merchant || 'Unnamed Transaction'}
            </p>
            <p className="table-text-secondary truncate text-[0.5em] tracking-wide opacity-70">
              <span className="md:hidden">{[tx.merchant, shortenAccountLabel(tx.account)].filter(Boolean).join(' • ')}</span>
              <span className="hidden md:inline">{[tx.merchant, tx.account].filter(Boolean).join(' • ')}</span>
            </p>
          </div>
        </div>
      }
      tags={
        <div className="relative group/tag flex items-center justify-center max-md:pointer-events-none" ref={tagRef}>
          {tx.tagIds && tx.tagIds.length > 0 ? (
            <button
              onClick={handleOpenTagPicker}
              className="flex items-center gap-1.5 px-2 h-5 rounded-full bg-white/[0.05] border border-white/[0.08] shadow-sm hover:bg-white/[0.12] hover:border-white/[0.15] transition-all"
            >
              <div
                className={`w-1.5 h-1.5 rounded-full ${getTagById(tx.tagIds[0])?.hex ? '' : getTagById(tx.tagIds[0])?.dotColor || 'bg-white'}`}
                style={getTagById(tx.tagIds[0])?.hex ? { backgroundColor: getTagById(tx.tagIds[0])?.hex } : {}}
              />
              <span className="text-[0.5625em] font-extrabold text-[#486e9e] leading-none group-hover/tag:text-white transition-colors">{tx.tagIds.length}</span>
            </button>
          ) : (
            <button
              onClick={handleOpenTagPicker}
              className="flex w-5 h-5 rounded-full items-center justify-center text-[#486e9e]/50 bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.08] hover:text-[#5b96f1] hover:border-[#5b96f1]/30 transition-all"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '10px' }}>sell</span>
            </button>
          )}
          {tagPickerOpen && (
            <TagPicker
              anchorRect={tagAnchorRect}
              selectedTagIds={tx.tagIds || []}
              onToggle={(tagId) => {
                const current = tx.tagIds || [];
                const next = current.includes(tagId) ? current.filter(id => id !== tagId) : [...current, tagId];
                onTagsChange?.(tx.id, next);
              }}
              onClearAll={() => { onTagsChange?.(tx.id, []); setTagPickerOpen(false); }}
              onClose={() => setTagPickerOpen(false)}
            />
          )}
        </div>
      }
      category={
        <div className="relative flex items-center overflow-hidden max-md:pointer-events-none">
          {tx.category ? (
            <CategoryChip
              refProp={catRef}
              onClick={handleOpenCatPicker}
              label={tx.category}
              emoji={tx.categoryEmoji}
              chipClassName={categoryVisual.chipClassName}
              chipStyle={categoryVisual.chipStyle}
              swatchClassName={categoryVisual.swatchClassName}
              swatchStyle={categoryVisual.swatchStyle}
            />
          ) : (
            <button
              ref={catRef}
              onClick={handleOpenCatPicker}
              className="flex items-center gap-1.5 px-3 h-5 rounded-full border border-dashed border-white/10 text-[0.5625em] font-extrabold text-[#486e9e] hover:border-[#5b96f1] hover:text-[#5b96f1] transition-all"
            >
              <span className="material-symbols-outlined text-[0.8125em]">add</span>
              CAT
            </button>
          )}
          {pickerOpen && (
            <CategoryPicker
              anchorRect={anchorRect}
              selectedCategoryId={tx.categoryId}
              selectedCategoryLabel={tx.category}
              onSelect={(label, emoji, cls, catId) => {
                onCategoryChange?.(tx.id, label, emoji, cls, catId);
                setPickerOpen(false);
              }}
              onClose={() => setPickerOpen(false)}
            />
          )}
        </div>
      }
      amount={
        <div className="flex items-center gap-1.5">
          <div className={`table-text-amount max-md:!text-[0.75rem] ${tx.income ? '!text-[#22c55e]' : ''} transition-transform duration-300 tabular-nums flex items-baseline gap-[0.2em]`}>
            {(() => {
              const amountValue = tx.amountValue ?? parseFloat(tx.amount.replace(/[^0-9.-]/g, ''));
              const currency = tx.currency || baseCurrency;
              const { symbol, number } = splitCurrencyParts(amountValue, currency);
              return <>
                <span className="text-[0.7em] font-extrabold opacity-60">{tx.income ? '+' : ''}{symbol}</span>
                <span>{number}</span>
              </>;
            })()}
          </div>
          {!tx.isReviewed && (
            <div
              className="w-1.5 h-1.5 rounded-full bg-[#007aff] shadow-[0_0_8px_rgba(0,122,255,0.6)] animate-pulse"
              title="Unreviewed"
            />
          )}
        </div>
      }
    />
  );
}

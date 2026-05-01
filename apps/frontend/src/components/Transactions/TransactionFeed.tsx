import { useState, useRef, useEffect } from 'react';
import type { TransactionGroup, Transaction } from '../../data/transactions';
import TransactionRow, { type TransactionRowItem } from './TransactionRow';
import { useTags } from '../../contexts/TagsContext';
import { CATEGORIES, CategoryPicker } from './CategoryPicker';
import { resolveCategoryVisual } from '../../lib/categoryColor';
import { TagPicker } from './TagPicker';
import { GoalPicker } from './GoalPicker';
import FilterBar from './FilterBar';
import { getNumericAmount, splitCurrencyParts } from '../../lib/transactions';
import { useCurrency } from '../../hooks/useCurrency';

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
  onToggleSelect: (id: string) => void;
  onSelectAll: (toggle: boolean) => void;
  onBulkCategoryChange: (category: string, emoji: string, cls: string) => void;
  onBulkTagToggle: (tagId: string) => void;
  onBulkClearTags: () => void;
  onBulkGoalChange: (goalId: string | undefined) => void;
  onBulkSetReviewed: () => void;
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
}

export default function TransactionFeed({ 
  groups, 
  viewMode = 'transaction',
  loading = false,
  error = null,
  activeId, 
  selectedIds,
  onSelect, 
  onToggleSelect,
  onSelectAll,
  onBulkCategoryChange,
  onBulkTagToggle,
  onBulkClearTags,
  onBulkGoalChange,
  onBulkSetReviewed,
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
  onRemoveSort
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimeout = useRef<NodeJS.Timeout | null>(null);
  const { currencyCode } = useCurrency();
  
  const [bulkPickerOpen, setBulkPickerOpen] = useState(false);
  const [bulkTagPickerOpen, setBulkTagPickerOpen] = useState(false);
  const [bulkGoalPickerOpen, setBulkGoalPickerOpen] = useState(false);
  const [bulkAnchorRect, setBulkAnchorRect] = useState<DOMRect | null>(null);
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
  const allVisibleIds = groups.flatMap(g => g.items.map(i => i.id));
  const isAllSelected = allVisibleIds.length > 0 && allVisibleIds.every(id => selectedIds.has(id));

  // Sync scroll indicator
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handleScroll = () => {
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

    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', handleScroll);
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
      <FilterBar 
        activeFilters={activeFilters} 
        onRemove={onRemoveFilter}
        onAddClick={onAddFilterClick}
        sortConfig={sortConfig}
        onRemoveSort={onRemoveSort}
      />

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
        className="flex-1 overflow-y-auto no-scrollbar relative"
      >
        {/* ── Master Select Header ── */}
        <div 
          onClick={() => onSelectAll(!isAllSelected)}
          className="flex items-center px-6 h-10 border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors cursor-pointer group"
        >
          <div className={`
            w-4 h-4 rounded flex-shrink-0 flex items-center justify-center transition-all mr-4
            ${isAllSelected 
              ? 'bg-[#5b96f1] border-[#5b96f1] text-white' 
              : 'border border-[#1e293b] text-transparent group-hover:border-[#5b96f1]/50'
            }
          `}>
            <span className="material-symbols-outlined text-[12px] font-bold">check</span>
          </div>
          <span className="flex-1 text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Master selection</span>
          {!isItemMode && <span className="w-48 shrink-0 px-4 text-right text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Category</span>}
          <span className="w-24 shrink-0 text-right text-[10px] font-extrabold text-[#486e9e] uppercase tracking-[1.5px]">Amount</span>
        </div>

        {!loading && !error && groups.length === 0 && (
          <FeedState
            title="No transactions found"
            body="This workspace has no transactions to display yet."
          />
        )}

        {loading && (
          <FeedState
            title="Loading transactions"
            body="Fetching live transactions for the current workspace."
          />
        )}

        {!loading && error && (
          <FeedState
            title="Transactions unavailable"
            body={error}
          />
        )}

        {!loading && !error && !isItemMode && groups.map((group) => (
          <div key={group.dateLabel}>
            <div className="table-header-condensed">
              <span className="table-text-header">{group.dateLabel}</span>
            </div>

            <div className="px-0">
              {group.items.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  isActive={tx.id === activeId}
                  isSelected={selectedIds.has(tx.id)}
                  onSelect={onSelect}
                  onToggleSelect={onToggleSelect}
                  onCategoryChange={onCategoryChange}
                  onTagsChange={(id, tags) => onTagsChange?.(id, tags)}
                  onItemSelect={onItemSelect}
                  activeItemId={activeItemId}
                />
              ))}
            </div>
          </div>
        ))}

        {!loading && !error && isItemMode && (
          <div className="flex flex-col">
            {groups.map((group) => (
              <div key={group.dateLabel}>
                <div className="table-header-condensed">
                  <span className="table-text-header">{group.dateLabel}</span>
                </div>
                {group.items.map((tx) => (
                  <ItemViewRow
                    key={tx.id}
                    tx={tx}
                    isActive={tx.id === activeId}
                    isSelected={selectedIds.has(tx.id)}
                    onSelect={onSelect}
                    onToggleSelect={onToggleSelect}
                    onCategoryChange={onCategoryChange}
                    onTagsChange={onTagsChange}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="h-32" />
      </div>

      {/* ── Bottom Section: Floating Toolbar & Summary ── */}
      <div className="flex-shrink-0 relative">
        {/* Floating Toolbar */}
        {selectedIds.size > 0 && (
          <div className="absolute left-1/2 -translate-x-1/2 -top-14 z-50">
            <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#0a1425] border border-[#1e293b] shadow-[0_16px_48px_rgba(0,0,0,0.8)] animate-in fade-in slide-in-from-bottom-3 duration-500">
              <div className="flex items-center gap-2 pr-2.5 border-r border-white/5">
                <div className="w-4 h-4 rounded bg-[#5b96f1] flex items-center justify-center">
                  <span className="material-symbols-outlined text-[12px] text-white font-bold">check</span>
                </div>
                <span className="text-[10px] font-bold text-white whitespace-nowrap">{selectedIds.size} selected</span>
              </div>
              <div className="flex items-center gap-1.5 relative">
                <div className="relative" ref={bulkCategoryRef}>
                  <BulkAction 
                    icon="pie_chart" 
                    label="Category" 
                    onClick={handleToggleBulkPicker} 
                  />
                  {bulkPickerOpen && (
                     <CategoryPicker
                       anchorRect={bulkAnchorRect}
                       onSelect={(l, e, c) => { onBulkCategoryChange(l, e, c); setBulkPickerOpen(false); }}
                       onClose={() => setBulkPickerOpen(false)}
                     />
                  )}
                </div>
                <div className="relative" ref={bulkTagRef}>
                  <BulkAction 
                    icon="sell" 
                    label="Tag" 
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
                <div className="relative" ref={bulkGoalRef}>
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
                <BulkAction
                  icon="check_circle"
                  label="Set Reviewed"
                  onClick={onBulkSetReviewed}
                />
                <BulkAction
                  icon="cached"
                  label={bulkRecurringMode === 'unset' ? 'Unset Recurring' : 'Set Recurring'}
                  onClick={onBulkRecurringToggle}
                />
                <button 
                  onClick={() => onSelectAll(false)}
                  className="w-8 h-8 rounded-lg bg-white/[0.03] border border-white/5 flex items-center justify-center text-[#486e9e] hover:text-[#5b96f1] transition-colors"
                  title="Clear selection"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Stats Summary Area */}
        <div className="flex items-center justify-around px-8 py-4 bg-[#010810]/80 backdrop-blur-xl border-t border-white/[0.03] shadow-[0_-20px_40px_rgba(0,0,0,0.7)]">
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

function BulkAction({ icon, label, onClick }: { icon: string; label: string; onClick?: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={`flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-white/5 text-[10px] font-bold text-white transition-all ${onClick ? 'bg-white/[0.05] hover:bg-white/[0.1] hover:-translate-y-0.5' : 'bg-white/[0.03] opacity-60'}`}
    >
      <span className="material-symbols-outlined text-[15px] text-[#486e9e]">{icon}</span>
      {label}
    </button>
  );
}

function Stat({ label, amount, currency, color }: { label: string; amount: number; currency: string; color: string }) {
  const { symbol, number } = splitCurrencyParts(amount, currency, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`text-[clamp(1rem,2.1vw,1.375rem)] font-extrabold tabular-nums tracking-tight flex items-baseline gap-[0.2em] ${color}`}>
        <span className="text-[0.7em] opacity-60">{symbol}</span>
        <span>{number}</span>
      </div>
      <div className="text-[clamp(0.5rem,0.9vw,0.5625rem)] font-extrabold text-[#486e9e] uppercase tracking-[0.11em]">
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
  tx, isActive, isSelected, onSelect, onToggleSelect, onCategoryChange, onTagsChange
}: {
  tx: Transaction;
  isActive: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onCategoryChange?: (id: string, category: string, categoryEmoji: string, categoryClass: string, categoryId?: string) => void;
  onTagsChange?: (id: string, tagIds: string[]) => void;
}) {
  const { getTagById } = useTags();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const catRef = useRef<HTMLButtonElement>(null);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);
  const [tagAnchorRect, setTagAnchorRect] = useState<DOMRect | null>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const categoryVisual = resolveCategoryVisual(tx.categoryClass);

  const handleOpenCatPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (catRef.current) setAnchorRect(catRef.current.getBoundingClientRect());
    setPickerOpen(true);
  };

  const handleOpenTagPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (tagRef.current) setTagAnchorRect(tagRef.current.getBoundingClientRect());
    setTagPickerOpen(true);
  };

  return (
    <div
      onClick={() => onSelect(tx.id)}
      className={`
        group cursor-pointer transition-all duration-150 border-b border-white/[0.04] last:border-b-0
        ${isActive ? 'bg-[#5b96f1]/10' : isSelected ? 'is-selected-indicator' : 'hover:bg-white/[0.03]'}
      `}
    >
      <div className="px-4 py-4 flex items-center gap-3">
        {/* Checkbox */}
        <div
          onClick={(e) => { e.stopPropagation(); onToggleSelect(tx.id); }}
          className={`
            w-4 h-4 rounded flex-shrink-0 flex items-center justify-center transition-all group
            ${isSelected
              ? 'bg-[#5b96f1] border-[#5b96f1] text-white'
              : 'border border-[#1e293b] text-transparent hover:border-[#5b96f1]/50'
            }
          `}
        >
          <span className="material-symbols-outlined text-[12px] font-bold">check</span>
        </div>

        {/* Col 1: item name (truncate) + account */}
        <div className="min-w-0 flex-1 overflow-hidden">
          <p className="text-[13px] font-bold text-white leading-snug truncate">{tx.merchant}</p>
          <p className="text-[11px] text-[#5b96f1] mt-0.5 leading-none truncate">{tx.account}</p>
        </div>

        {/* Tag indicator */}
        <div className="relative shrink-0" ref={tagRef}>
          {tx.tagIds && tx.tagIds.length > 0 ? (
            <button
              onClick={handleOpenTagPicker}
              className="flex items-center gap-1.5 px-1.5 h-5 rounded-full bg-white/[0.04] border border-white/5 hover:bg-white/[0.1] transition-all"
            >
              <div
                className={`w-1.5 h-1.5 rounded-full ${getTagById(tx.tagIds[0])?.hex ? '' : getTagById(tx.tagIds[0])?.dotColor || 'bg-white'}`}
                style={getTagById(tx.tagIds[0])?.hex ? { backgroundColor: getTagById(tx.tagIds[0])?.hex } : {}}
              />
              <span className="text-[10px] font-extrabold text-[#486e9e] leading-none">{tx.tagIds.length}</span>
            </button>
          ) : (
            <button
              onClick={handleOpenTagPicker}
              className="w-5 h-5 rounded-full flex items-center justify-center text-[#486e9e]/70 opacity-60 hover:opacity-100 hover:bg-white/[0.05] hover:text-white transition-all"
            >
              <span className="material-symbols-outlined text-[14px]">sell</span>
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

        {/* Col 2: category + store */}
        <div className="shrink-0 w-44">
          {tx.category ? (
            <button
              ref={catRef}
              onClick={handleOpenCatPicker}
              className={`table-tag-condensed inline-flex w-fit ${categoryVisual.chipClassName} shadow-sm max-w-full`}
              style={categoryVisual.chipStyle}
            >
              <div
                className={`w-2 h-2 rounded-sm shrink-0 ${categoryVisual.swatchClassName}`}
                style={categoryVisual.swatchStyle}
              />
              <span className="text-[12px] shrink-0">{tx.categoryEmoji}</span>
              <span className="truncate leading-none uppercase tracking-wider">{tx.category}</span>
            </button>
          ) : (
            <button
              ref={catRef}
              onClick={handleOpenCatPicker}
              className="flex items-center gap-1.5 px-3 py-0.5 rounded-full border border-dashed border-white/10 text-[9px] font-extrabold text-[#486e9e] hover:border-[#5b96f1] hover:text-[#5b96f1] transition-all"
            >
              <span className="material-symbols-outlined text-[13px]">add</span>
              CAT
            </button>
          )}
          {tx.itemStoreName && (
            <p className="text-[11px] text-[#486e9e] mt-0.5 leading-none truncate">{tx.itemStoreName}</p>
          )}
          {pickerOpen && (
            <CategoryPicker
              anchorRect={anchorRect}
              onSelect={(label, emoji, cls, catId) => {
                onCategoryChange?.(tx.id, label, emoji, cls, catId);
                setPickerOpen(false);
              }}
              onClose={() => setPickerOpen(false)}
            />
          )}
        </div>

        {/* Col 3: amount + review indicator */}
        <div className="shrink-0 w-24 flex items-center justify-end gap-2">
          <p className={`text-[13px] font-extrabold tabular-nums text-right ${tx.income ? 'text-[#22c55e]' : 'text-white'}`}>
            {tx.income ? '+' : ''}{tx.amount}
          </p>
          {!tx.isReviewed && (
            <div
              className="w-1.5 h-1.5 rounded-full bg-[#007aff] shadow-[0_0_8px_rgba(0,122,255,0.6)] animate-pulse"
              title="Unreviewed"
            />
          )}
        </div>
      </div>
    </div>
  );
}

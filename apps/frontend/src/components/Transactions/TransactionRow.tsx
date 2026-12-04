import React, { useState, useRef, useEffect, useCallback, useMemo, memo } from 'react';
import type { Transaction } from '../../data/transactions';
import { CATEGORIES, CategoryPicker } from './CategoryPicker';
import { TagPicker } from './TagPicker';
import { TransactionRowLayout } from './TransactionRowLayout';
import { CategoryChip } from './CategoryChip';
import { useTags } from '../../contexts/TagsContext';
import { useEnvironment } from '../../contexts/EnvironmentContext';
import { useTransactions } from '../../contexts/TransactionsContext';
import {
  getTransactionDetails,
  replaceTransactionItems,
  type ApiTransactionItemResponse,
} from '../../api/transactionService';
import categoryService from '../../api/categoryService';
import { flattenCategoryOptions, type CategoryOption } from '../../lib/categoryOptions';
import { resolveCategoryVisual } from '../../lib/categoryColor';
import { resolveReceiptLineName } from '../../lib/itemView';
import { splitCurrencyParts, getNumericAmount, shortenAccountLabel } from '../../lib/transactions';
import { formatMoney } from '../../lib/currency';

export { CATEGORIES };

interface ItemRowState {
  id: string;
  name: string;
  categoryId: string;
  categoryLabel: string;
  categoryEmoji: string;
  categoryClass: string;
  amount: number;
  quantity?: number | null;
  unitPrice?: number | null;
  note: string;
  tagIds?: string[];
}

export type TransactionRowItem = ItemRowState;

function mapItemToRow(item: ApiTransactionItemResponse): ItemRowState {
  return {
    id: item.id,
    name: item.name,
    categoryId: item.categoryId || '',
    categoryLabel: (item.categoryName || '').toUpperCase(),
    categoryEmoji: '',
    categoryClass: 'bg-white/[0.05] text-white/80',
    amount: Number(item.amount || 0),
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    note: item.note || '',
    tagIds: item.tagIds || [],
  };
}

interface RowProps {
  tx: Transaction;
  isActive?: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onOpen?: (id: string) => void;
  onToggleSelect?: (id: string) => void;
  onCategoryChange?: (id: string, category: string, categoryEmoji: string, categoryClass: string, categoryId?: string) => void;
  onTagsChange?: (id: string, tagIds: string[]) => void;
  onItemSelect?: (parentTx: Transaction, item: TransactionRowItem) => void;
  activeItemId?: string | null;
  compact?: boolean;
  variant?: 'default' | 'history';
  tagsInteractive?: boolean;
}

function TransactionRow({ 
  tx, 
  isActive = false, 
  isSelected, 
  onSelect, 
  onOpen,
  onToggleSelect = () => {}, 
  onCategoryChange, 
  onTagsChange, 
  onItemSelect,
  activeItemId = null,
  compact = false,
  variant = 'default',
  tagsInteractive = true,
}: RowProps) {
  const { getTagById } = useTags();
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const baseCurrency = currentEnvironment?.baseCurrency || 'PLN';
  const { reloadTransactions } = useTransactions();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [tagAnchorRect, setTagAnchorRect] = useState<DOMRect | null>(null);
  const catRef = useRef<HTMLButtonElement>(null);

  const tagRef = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const detailsPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);
  const isTouchRef = useRef(false);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const pressMovedRef = useRef(false);

  const hasItems = Boolean(tx.isItemized && (tx.itemCount ?? 0) > 1);
  const [expanded, setExpanded] = useState(false);
  const [items, setItems] = useState<ItemRowState[] | null>(null);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<CategoryOption[]>([]);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const txCategoryVisual = resolveCategoryVisual(tx.categoryClass);

  const ensureItemsLoaded = useCallback(async () => {
    if (!currentEnvironmentId || items !== null) return;
    setItemsLoading(true);
    setItemsError(null);
    try {
      const [details, categoryTree] = await Promise.all([
        getTransactionDetails(currentEnvironmentId, tx.id),
        categoryService.listCategories(currentEnvironmentId),
      ]);
      const options = flattenCategoryOptions(categoryTree);
      setCategoryOptions(options);
      const optionsByLabel = new Map(options.map((o) => [o.label.toUpperCase(), o]));
      setItems(
        await Promise.all((details.items || []).map(async (item) => {
          const row = mapItemToRow(item);
          row.name = await resolveReceiptLineName(currentEnvironmentId, item);
          const opt = optionsByLabel.get(row.categoryLabel);
          if (opt) {
            row.categoryEmoji = opt.emoji;
            row.categoryClass = opt.cls;
          }
          return row;
        })),
      );
    } catch (loadError) {
      console.error('Failed to load transaction items:', loadError);
      setItemsError('Unable to load items.');
    } finally {
      setItemsLoading(false);
    }
  }, [currentEnvironmentId, items, tx.id]);

  const stopRowGesture = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const handleToggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !expanded;
    setExpanded(next);
    if (next) {
      void ensureItemsLoaded();
    }
  };

  const persistItems = useCallback(
    async (next: ItemRowState[], itemId: string) => {
      if (!currentEnvironmentId) return;
      setSavingItemId(itemId);
      try {
        await replaceTransactionItems(currentEnvironmentId, tx.id, {
          items: next.map((it) => ({
            name: it.name,
            categoryId: it.categoryId || undefined,
            amount: it.amount,
            quantity: it.quantity ?? undefined,
            unitPrice: it.unitPrice ?? undefined,
            note: it.note || undefined,
          })),
        });
        await reloadTransactions();
      } catch (saveError) {
        console.error('Failed to save transaction item change:', saveError);
        setItemsError('Unable to save change.');
      } finally {
        setSavingItemId(null);
      }
    },
    [currentEnvironmentId, tx.id, reloadTransactions],
  );

  const handleItemCategoryChange = (
    itemId: string,
    label: string,
    emoji: string,
    cls: string,
  ) => {
    const option = categoryOptions.find((o) => o.label.toUpperCase() === label.toUpperCase());
    setItems((prev) => {
      if (!prev) return prev;
      const next = prev.map((it) =>
        it.id === itemId
          ? {
              ...it,
              categoryId: option?.id || '',
              categoryLabel: label.toUpperCase(),
              categoryEmoji: emoji,
              categoryClass: cls,
            }
          : it,
      );
      void persistItems(next, itemId);
      return next;
    });
  };

  const handleOpenCatPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window !== 'undefined' && window.innerWidth < 768) return;
    if (catRef.current) {
      setAnchorRect(catRef.current.getBoundingClientRect());
    }
    setPickerOpen(true);
  };

  const handleOpenTagPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window !== 'undefined' && window.innerWidth < 768) return;
    if (tagRef.current) {
      setTagAnchorRect(tagRef.current.getBoundingClientRect());
    }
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

    // Touch never opens details from a double tap. A short touch on a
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
    <>
    <TransactionRowLayout
      variant="row"
      data-id={tx.id}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={cancelPress}
      onPointerCancel={cancelPress}
      className={`${isActive ? 'bg-[#5b96f1]/10' : ''} ${isSelected ? 'is-selected' : ''}`}
      leading={
        <div className="relative">
          {/* Expand button: floats left of checkbox, does not affect its position */}
          {hasItems && (
            <button
              type="button"
              className="absolute right-full mr-1 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center text-white/30 hover:text-white/70 transition-colors"
              onPointerDown={stopRowGesture}
              onPointerUp={stopRowGesture}
              onClick={handleToggleExpand}
              title={expanded ? 'Collapse items' : 'Expand items'}
            >
              <span
                className="material-symbols-outlined text-[1em] transition-transform duration-200"
                style={{ transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)' }}
              >
                expand_more
              </span>
            </button>
          )}
          {/* Checkbox */}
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
        <div className={`relative group/tag flex items-center justify-center max-md:pointer-events-none ${tagsInteractive ? '' : 'md:opacity-0 md:pointer-events-none md:select-none'}`} ref={tagRef}>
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
          {tagsInteractive && tagPickerOpen && (
            <TagPicker
              anchorRect={tagAnchorRect}
              selectedTagIds={tx.tagIds || []}
              onToggle={(tagId) => {
                const current = tx.tagIds || [];
                const next = current.includes(tagId) ? current.filter(id => id !== tagId) : [...current, tagId];
                onTagsChange?.(tx.id, next);
              }}
              onClose={() => setTagPickerOpen(false)}
            />
          )}
        </div>
      }
      category={
        <div className="relative flex items-center overflow-visible">
          {/* Category chip */}
          {hasItems ? (
            <>
              {/* Desktop basket icon — same style as mobile */}
              <div className="hidden md:flex h-8 w-8 shrink-0 items-center justify-center overflow-visible">
                <button
                  type="button"
                  onPointerDown={stopRowGesture}
                  onPointerUp={stopRowGesture}
                  onClick={handleToggleExpand}
                  title={expanded ? 'Collapse items' : 'Expand items to categorize each line'}
                  className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/[0.12] bg-white/[0.05] text-white/70 shadow-sm hover:bg-white/[0.10] hover:text-white transition-all overflow-visible"
                >
                  <svg viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg">
                    <path d="M3 5.5h14l-1.8 8.5H4.8L3 5.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
                    <path d="M6.5 5.5L8 2.5M13.5 5.5L12 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                    <circle cx="7" cy="16" r="1" fill="currentColor"/>
                    <circle cx="13" cy="16" r="1" fill="currentColor"/>
                  </svg>
                  <span className="pointer-events-none absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-white/20 px-0.5 text-[8px] font-bold tabular-nums leading-none text-white border border-white/10">
                    {tx.itemCount}
                  </span>
                </button>
              </div>
              {/* Mobile basket icon */}
              <button
                type="button"
                onPointerDown={stopRowGesture}
                onPointerUp={stopRowGesture}
                onClick={handleToggleExpand}
                title={expanded ? 'Collapse items' : 'Expand items to categorize each line'}
                className="relative flex md:hidden h-6 w-6 items-center justify-center rounded-md border border-white/[0.12] bg-white/[0.05] text-white/70 transition-all active:bg-white/[0.10]"
              >
                <svg viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg">
                  <path d="M3 5.5h14l-1.8 8.5H4.8L3 5.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
                  <path d="M6.5 5.5L8 2.5M13.5 5.5L12 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                  <circle cx="7" cy="16" r="1" fill="currentColor"/>
                  <circle cx="13" cy="16" r="1" fill="currentColor"/>
                </svg>
                <span className="pointer-events-none absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-white/20 px-0.5 text-[8px] font-bold tabular-nums leading-none text-white border border-white/10">
                  {tx.itemCount}
                </span>
              </button>
            </>
          ) : tx.category ? (
            <CategoryChip
              refProp={catRef}
              onClick={handleOpenCatPicker}
              label={tx.category}
              emoji={tx.categoryEmoji}
              chipClassName={`${txCategoryVisual.chipClassName} max-md:pointer-events-none`}
              chipStyle={txCategoryVisual.chipStyle}
              swatchClassName={txCategoryVisual.swatchClassName}
              swatchStyle={txCategoryVisual.swatchStyle}
            />
          ) : (
            <button
              ref={catRef}
              onClick={handleOpenCatPicker}
              className="max-md:pointer-events-none flex items-center gap-1.5 px-3 h-5 rounded-full border border-dashed border-white/10 text-[0.5625em] font-extrabold text-[#486e9e] hover:border-[#5b96f1] hover:text-[#5b96f1] transition-all"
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
              const amountValue = getNumericAmount(tx);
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

    {expanded && hasItems && (
      <div className="bg-white/[0.01]">
        {itemsLoading && (
          <div className="px-12 py-3 text-[var(--font-size-app-body)] text-white/35 uppercase tracking-wider">
            Loading items…
          </div>
        )}
        {itemsError && !itemsLoading && (
          <div className="px-12 py-3 text-[var(--font-size-app-body)] text-red-400/80 uppercase tracking-wider">
            {itemsError}
          </div>
        )}
        {!itemsLoading && !itemsError && items && items.length === 0 && (
          <div className="px-12 py-3 text-[var(--font-size-app-body)] text-white/35 uppercase tracking-wider">
            No items recorded.
          </div>
        )}
        {!itemsLoading && !itemsError && items && items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <ItemSubRow
              key={item.id}
              item={item}
              isLast={isLast}
              currency={tx.currency || baseCurrency}
              saving={savingItemId === item.id}
              isActive={activeItemId === item.id}
              onCategoryChange={(label, emoji, cls) => handleItemCategoryChange(item.id, label, emoji, cls)}
              onSelect={() => onItemSelect?.(tx, item)}
            />
          );
        })}
      </div>
    )}
    </>
  );
}

interface ItemSubRowProps {
  item: ItemRowState;
  isLast: boolean;
  currency: string;
  saving: boolean;
  isActive: boolean;
  onCategoryChange: (label: string, emoji: string, cls: string) => void;
  onSelect: () => void;
}

function ItemSubRow({ item, isLast, currency, saving, isActive, onCategoryChange, onSelect }: ItemSubRowProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const catRef = useRef<HTMLButtonElement>(null);
  const categoryVisual = resolveCategoryVisual(item.categoryClass);

  const handleOpenPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window !== 'undefined' && window.innerWidth < 768) return;
    if (catRef.current) {
      setAnchorRect(catRef.current.getBoundingClientRect());
    }
    setPickerOpen(true);
  };

  const formatted = formatMoney(Math.abs(item.amount), currency, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <TransactionRowLayout
      variant="row"
      onClick={onSelect}
      className={`!py-[6px] cursor-pointer border-l-4 !border-l-transparent ${isActive ? 'bg-[#5b96f1]/10 !border-l-[#5b96f1]' : 'hover:bg-white/[0.02]'}`}
      leading={
        /* Same fixed size as checkbox so column doesn't shift */
        <div className="w-3 md:w-4 h-3 md:h-4 shrink-0" />
      }
      merchant={
        <div className="flex items-center gap-1.5 min-w-0">
          {/* Tree connector */}
          <div className="shrink-0 self-stretch flex flex-col items-center" style={{ width: '10px' }}>
            <div className={`w-px bg-white/[0.07] ${isLast ? 'h-1/2' : 'h-full'}`} />
          </div>
          <div className="w-2.5 h-px bg-white/[0.07] shrink-0" />
          <span className="text-[0.75em] text-white/70 truncate">{item.name || 'Unnamed item'}</span>
          {(item.quantity != null || item.unitPrice != null) && (
            <span className="shrink-0 text-[0.7em] text-white/40 tabular-nums">
              {item.quantity != null ? item.quantity : ''}
              {item.unitPrice != null ? ` × ${item.unitPrice}` : ''}
            </span>
          )}
        </div>
      }
      tags={<div />}
      category={
        <div className="relative flex items-center overflow-hidden">
          {item.categoryLabel ? (
            <CategoryChip
              refProp={catRef}
              onClick={handleOpenPicker}
              label={item.categoryLabel}
              emoji={item.categoryEmoji}
              chipClassName={`${categoryVisual.chipClassName} max-md:pointer-events-none`}
              chipStyle={categoryVisual.chipStyle}
              swatchClassName={categoryVisual.swatchClassName}
              swatchStyle={categoryVisual.swatchStyle}
              saving={saving}
            />
          ) : (
            <button
              ref={catRef}
              onClick={handleOpenPicker}
              className={`max-md:pointer-events-none flex items-center gap-1.5 px-3 h-5 rounded-full border border-dashed border-white/10 text-[0.5625em] font-extrabold text-[#486e9e] hover:border-[#5b96f1] hover:text-[#5b96f1] transition-all ${saving ? 'opacity-60' : ''}`}
            >
              <span className="material-symbols-outlined text-[0.8125em]">add</span>
              CAT
            </button>
          )}
          {pickerOpen && (
            <CategoryPicker
              anchorRect={anchorRect}
              selectedCategoryLabel={item.categoryLabel}
              onSelect={(label, emoji, cls) => {
                onCategoryChange(label, emoji, cls);
                setPickerOpen(false);
              }}
              onClose={() => setPickerOpen(false)}
            />
          )}
        </div>
      }
      amount={
        <div className="table-text-amount max-md:!text-[0.75rem] text-white/70 tabular-nums">{formatted}</div>
      }
    />
  );
}
export default React.memo(TransactionRow);

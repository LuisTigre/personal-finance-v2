import { useState, useRef, useCallback } from 'react';
import type { Transaction } from '../../data/transactions';
import { CATEGORIES, CategoryPicker } from './CategoryPicker';
import { TagPicker } from './TagPicker';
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
import { splitCurrencyParts } from '../../lib/transactions';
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
    note: item.note || '',
    tagIds: item.tagIds || [],
  };
}

interface RowProps {
  tx: Transaction;
  isActive?: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onToggleSelect?: (id: string) => void;
  onCategoryChange?: (id: string, category: string, categoryEmoji: string, categoryClass: string, categoryId?: string) => void;
  onTagsChange?: (id: string, tagIds: string[]) => void;
  onItemSelect?: (parentTx: Transaction, item: TransactionRowItem) => void;
  activeItemId?: string | null;
  compact?: boolean;
  variant?: 'default' | 'history';
}

export default function TransactionRow({ 
  tx, 
  isActive = false, 
  isSelected, 
  onSelect, 
  onToggleSelect = () => {}, 
  onCategoryChange, 
  onTagsChange, 
  onItemSelect,
  activeItemId = null,
  compact = false,
  variant = 'default'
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
        (details.items || []).map((item) => {
          const row = mapItemToRow(item);
          const opt = optionsByLabel.get(row.categoryLabel);
          if (opt) {
            row.categoryEmoji = opt.emoji;
            row.categoryClass = opt.cls;
          }
          return row;
        }),
      );
    } catch (loadError) {
      console.error('Failed to load transaction items:', loadError);
      setItemsError('Unable to load items.');
    } finally {
      setItemsLoading(false);
    }
  }, [currentEnvironmentId, items, tx.id]);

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
    if (catRef.current) {
      setAnchorRect(catRef.current.getBoundingClientRect());
    }
    setPickerOpen(true);
  };

  const handleOpenTagPicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (tagRef.current) {
      setTagAnchorRect(tagRef.current.getBoundingClientRect());
    }
    setTagPickerOpen(true);
  };

  return (
    <>
    <div
      onClick={() => onSelect(tx.id)}
      data-id={tx.id}
      className={`table-row-condensed group transaction-row ${isActive ? 'bg-[#5b96f1]/10' : ''} ${isSelected ? 'is-selected-indicator' : ''}`}
    >
      {/* --- Checkbox Area --- */}
      <div 
        onClick={(e) => { e.stopPropagation(); onToggleSelect(tx.id); }}
        className={`
          w-4 h-4 rounded flex-shrink-0 flex items-center justify-center transition-all mr-4
          ${isSelected 
            ? 'bg-[#5b96f1] border-[#5b96f1] text-white' 
            : 'border border-[#1e293b] text-transparent group-hover:border-[#5b96f1]/50'
          }
        `}
      >
        <span className="material-symbols-outlined text-[12px] font-bold">check</span>
      </div>

      {/* --- Expand toggle (only for itemized transactions with > 1 items) --- */}
      <div className="w-4 h-4 flex items-center justify-center shrink-0 mr-2">
        {hasItems ? (
          <button
            type="button"
            className="w-4 h-4 flex items-center justify-center text-white/30 hover:text-white/70 transition-colors"
            onClick={handleToggleExpand}
            title={expanded ? 'Collapse items' : 'Expand items'}
          >
            <span
              className="material-symbols-outlined text-[16px] transition-transform duration-200"
              style={{ transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)' }}
            >
              expand_more
            </span>
          </button>
        ) : null}
      </div>

      {/* --- Merchant & Account Info --- */}
      <div className="flex-1 min-w-0 flex items-center gap-2 group/text">
        <p className="table-text-primary max-w-[70%] shrink-0">
          {tx.merchant}
        </p>
        <div className="flex items-center gap-2 overflow-hidden">
          {tx.isRecurring && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border border-[#22c55e]/20 bg-[#22c55e]/10 text-[8px] font-extrabold uppercase tracking-[0.5px] text-[#22c55e] shrink-0">
              <span className="material-symbols-outlined text-[10px]">cached</span>
              Recurring
            </span>
          )}
           {tx.account && (
             <>
               <div className="w-[1px] h-2.5 bg-white/10 shrink-0" />
               <span className="table-text-secondary truncate">{tx.account}</span>
             </>
           )}
        </div>
      </div>

      {/* --- Category Area --- */}
      <div className="relative w-48 shrink-0 px-4 flex justify-end items-center gap-2">
        {/* Tag Indicator (Dot + Count) */}
        <div className="relative group/tag" ref={tagRef}>
          {tx.tagIds && tx.tagIds.length > 0 ? (
            <button 
              onClick={handleOpenTagPicker}
              className="flex items-center gap-1.5 px-1.5 h-5 rounded-full bg-white/[0.04] border border-white/5 shadow-sm hover:bg-white/[0.1] transition-all"
            >
              <div 
                className={`w-1.5 h-1.5 rounded-full ${getTagById(tx.tagIds[0])?.hex ? '' : getTagById(tx.tagIds[0])?.dotColor || 'bg-white'}`} 
                style={getTagById(tx.tagIds[0])?.hex ? { backgroundColor: getTagById(tx.tagIds[0])?.hex } : {}}
              />
              <span className="text-[10px] font-extrabold text-[#486e9e] leading-none mb-0.5 group-hover/tag:text-white">{tx.tagIds.length}</span>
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
              onClose={() => setTagPickerOpen(false)}
            />
          )}
        </div>

        {hasItems ? (
          <button
            type="button"
            onClick={handleToggleExpand}
            title={expanded ? 'Collapse items' : 'Expand items to categorize each line'}
            className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/10 text-[9px] font-extrabold text-white/60 hover:bg-white/[0.08] hover:text-white transition-all"
          >
            <span className="material-symbols-outlined text-[12px]">dynamic_feed</span>
            <span className="uppercase tracking-wider">Mixed</span>
            <span className="text-[10px] font-mono tabular-nums text-white/35">{tx.itemCount}</span>
          </button>
        ) : tx.category ? (
          <button
            ref={catRef}
            onClick={handleOpenCatPicker}
            className={`table-tag-condensed ${txCategoryVisual.chipClassName} shadow-sm max-w-full`}
            style={txCategoryVisual.chipStyle}
          >
            <div
              className={`w-2 h-2 rounded-sm shrink-0 ${txCategoryVisual.swatchClassName}`}
              style={txCategoryVisual.swatchStyle}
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

      {/* --- Amount Area --- */}
      <div className="flex items-center gap-2 ml-4">
        <div className={`table-text-amount ${tx.income ? '!text-[#22c55e]' : ''} transition-transform duration-300 tabular-nums flex items-baseline gap-[0.2em]`}>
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
        
        {/* Review Indicator (Blue Dot) */}
        {!tx.isReviewed && (
          <div 
            className="w-1.5 h-1.5 rounded-full bg-[#007aff] shadow-[0_0_8px_rgba(0,122,255,0.6)] animate-pulse" 
            title="Unreviewed"
          />
        )}
      </div>
    </div>

    {expanded && hasItems && (
      <div className="bg-white/[0.01]">
        {itemsLoading && (
          <div className="px-12 py-3 text-[11px] text-white/35 uppercase tracking-wider">
            Loading items…
          </div>
        )}
        {itemsError && !itemsLoading && (
          <div className="px-12 py-3 text-[11px] text-red-400/80 uppercase tracking-wider">
            {itemsError}
          </div>
        )}
        {!itemsLoading && !itemsError && items && items.length === 0 && (
          <div className="px-12 py-3 text-[11px] text-white/35 uppercase tracking-wider">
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
    <div
      onClick={onSelect}
      className={`table-row-condensed border-l-4 !border-l-transparent !py-[6px] cursor-pointer ${isActive ? 'bg-[#5b96f1]/10 !border-l-[#5b96f1]' : 'hover:bg-white/[0.02]'}`}
    >
      {/* spacer to align with checkbox + chevron columns of parent row */}
      <div className="w-4 mr-4 shrink-0" />
      <div className="flex items-center w-4 shrink-0 self-stretch mr-2">
        <div className="w-4 shrink-0 self-stretch flex flex-col items-center">
          <div className={`w-px bg-white/[0.07] ${isLast ? 'h-1/2' : 'h-full'}`} />
        </div>
      </div>

      <div className="flex-1 min-w-0 flex items-center gap-2">
        <div className="w-3 h-px bg-white/[0.07] shrink-0" />
        <span className="text-[12px] text-white/70 truncate">{item.name || 'Unnamed item'}</span>
      </div>

      {/* Category */}
      <div className="relative w-48 shrink-0 px-4 flex justify-end items-center gap-2">
        {item.categoryLabel ? (
          <button
            ref={catRef}
            onClick={handleOpenPicker}
            className={`table-tag-condensed ${categoryVisual.chipClassName} shadow-sm max-w-full ${saving ? 'opacity-60' : ''}`}
            style={categoryVisual.chipStyle}
          >
            <div
              className={`w-2 h-2 rounded-sm shrink-0 ${categoryVisual.swatchClassName}`}
              style={categoryVisual.swatchStyle}
            />
            {item.categoryEmoji && <span className="text-[12px] shrink-0">{item.categoryEmoji}</span>}
            <span className="truncate leading-none uppercase tracking-wider">{item.categoryLabel}</span>
          </button>
        ) : (
          <button
            ref={catRef}
            onClick={handleOpenPicker}
            className={`flex items-center gap-1.5 px-3 py-0.5 rounded-full border border-dashed border-white/10 text-[9px] font-extrabold text-[#486e9e] hover:border-[#5b96f1] hover:text-[#5b96f1] transition-all ${saving ? 'opacity-60' : ''}`}
          >
            <span className="material-symbols-outlined text-[13px]">add</span>
            CAT
          </button>
        )}
        {pickerOpen && (
          <CategoryPicker
            anchorRect={anchorRect}
            onSelect={(label, emoji, cls) => {
              onCategoryChange(label, emoji, cls);
              setPickerOpen(false);
            }}
            onClose={() => setPickerOpen(false)}
          />
        )}
      </div>

      {/* Amount */}
      <div className="flex items-center gap-2 ml-4">
        <div className="table-text-amount text-white/70 tabular-nums">{formatted}</div>
      </div>
    </div>
  );
}

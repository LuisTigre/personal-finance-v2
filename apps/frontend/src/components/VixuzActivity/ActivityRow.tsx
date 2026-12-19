/**
 * One transaction row, same markup and classes as the mockup's .tx-row.
 * Itemized transactions are bundles: a count pill with a chevron on the right (like a grouped
 * phone notification), and a .sub-list loaded from the API (transaction details) when first opened.
 * Desktop (≥768px) shows the same row as columns: merchant · account · category · tags · amount.
 */
import { useEffect, useRef, useState } from 'react';
import type { Transaction } from '../../data/transactions';
import type { ApiTransactionItemResponse } from '../../api/transactionService';
import { getTransactionDetails } from '../../api/transactionService';
import { getReceiptPrices, type LinePrice } from '../../api/priceService';
import { useTags } from '../../contexts/TagsContext';
import { acronymSize, badgeCount, chipClass, chipLabel, dateLong, merchantTile, money, plainAmount, qtyLabel, txName } from './format';
import WebLogo from '../WebLogo';
import TransferBankIcon from '../Shared/TransferBankIcon';
import { debtLink, isAccountTransfer, isBalanceAdjustment } from '../../lib/transactions';

export interface SubItemOpen {
  item: ApiTransactionItemResponse;
  parent: Transaction;
}

interface ActivityRowProps {
  tx: Transaction;
  environmentId: string | null;
  selected: boolean;
  selectMode: boolean;
  onOpen: (tx: Transaction) => void;
  onOpenItem: (open: SubItemOpen) => void;
  onToggleSelect: (id: string) => void;
  /** Desktop gestures: Ctrl/Cmd+click toggles, Shift+click selects the range from the last row. */
  onSelectGesture?: (id: string, mode: 'toggle' | 'range') => void;
  /** Local edits made in the detail sheet, keyed by item id. */
  itemPatches?: Record<string, Partial<ApiTransactionItemResponse>>;
  /** Just marked reviewed under the To review filter: fades before it is hidden. */
  leaving?: boolean;
  /** Open in the desktop detail panel. */
  active?: boolean;
  /** Receipt line open in the desktop detail panel. */
  activeItemId?: string | null;
  /** Desktop category column: opens the category picker for this row. */
  onCategoryClick?: (tx: Transaction, anchor: DOMRect) => void;
  /** Show the purchase date on the row. Used when the row is lifted out of its date group. */
  showPurchaseDate?: boolean;
  /**
   * Search matched this row only through receipt lines: their ids.
   * The row opens, those lines are highlighted and the others dimmed.
   * Back to null (search cleared or the row matches itself): the row returns to how it was.
   */
  searchItemIds?: string[] | null;
  /** Opened by the user before (the page remembers it, so a row hidden by a search comes back open). */
  defaultOpen?: boolean;
  /** The user opened or closed the row (not the search). */
  onOpenChange?: (id: string, open: boolean) => void;
}

/** Longest tag name shown in the desktop Tags column. */
const TAG_MAX_CHARS = 14;

const isUncategorized = (category?: string) => !category || /uncategori[sz]ed/i.test(category);

const Chevron = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
);

export default function ActivityRow({ tx, environmentId, selected, selectMode, onOpen, onOpenItem, onToggleSelect, onSelectGesture, itemPatches, leaving, active, activeItemId, onCategoryClick, showPurchaseDate, searchItemIds, defaultOpen, onOpenChange }: ActivityRowProps) {
  const isBundle = Boolean(tx.isItemized && (tx.itemCount ?? 0) > 0);
  const [open, setOpen] = useState(Boolean(defaultOpen && isBundle));
  const [items, setItems] = useState<ApiTransactionItemResponse[] | null>(null);
  const [itemsError, setItemsError] = useState(false);
  /** Receipt lines that are cheaper at another store, by line id. */
  const [cheaper, setCheaper] = useState<Record<string, LinePrice>>({});

  const { getTagById } = useTags();
  const rowTags = (tx.tagIds || []).map((id) => getTagById(id)).filter((t): t is NonNullable<typeof t> => Boolean(t));
  const name = txName(tx);
  // A payment or loan linked to a debt keeps its merchant; money borrowed shows as arrived.
  const debt = debtLink(tx);
  const credit = tx.income || debt?.side === 'borrow';
  const tile = merchantTile(name, tx.account, tx.merchantAcronym, {
    primary: tx.merchantPrimaryColor,
    secondary: tx.merchantSecondaryColor,
  });
  const amount = tx.amountValue ?? 0;
  const currency = tx.currency || 'PLN';

  /** Search matched this row only through its receipt lines. */
  const searchOpened = isBundle && Boolean(searchItemIds?.length);

  async function loadItems() {
    if (items !== null || !environmentId) return;
    try {
      const res = await getTransactionDetails(environmentId, tx.id);
      setItems(res.items);
      // Where each line is cheaper; a missing answer just shows no hint.
      getReceiptPrices(environmentId, tx.id)
        .then((lines) => setCheaper(Object.fromEntries(lines.filter((l) => l.saving).map((l) => [l.lineId, l]))))
        .catch(() => undefined);
    } catch {
      setItemsError(true);
    }
  }

  async function toggleBundle() {
    const next = !open;
    setOpen(next);
    // While a search holds the row open, the user's toggle is not remembered: clearing the search restores the earlier state.
    if (!searchOpened) onOpenChange?.(tx.id, next);
    if (next) await loadItems();
  }

  // Back open after being hidden: load its lines again.
  useEffect(() => {
    if (open) void loadItems();
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Search through receipt lines: open the row, and put it back as it was when the search no longer needs it.
  const openBeforeSearch = useRef<boolean | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    if (searchOpened) {
      if (openBeforeSearch.current === null) openBeforeSearch.current = openRef.current;
      setOpen(true);
      void loadItems();
    } else if (openBeforeSearch.current !== null) {
      setOpen(openBeforeSearch.current);
      openBeforeSearch.current = null;
    }
    // loadItems reads the latest state; only the search state should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchOpened]);
  const searchHit = searchOpened ? new Set(searchItemIds) : null;

  function handleClick(e: React.MouseEvent) {
    if (onSelectGesture && (e.shiftKey || e.metaKey || e.ctrlKey)) {
      onSelectGesture(tx.id, e.shiftKey ? 'range' : 'toggle');
      return;
    }
    if (selectMode) { onToggleSelect(tx.id); return; }
    if (isBundle) void toggleBundle();
    else onOpen(tx);
  }

  return (
    <>
      <div
        className={`tx-row${selected ? ' selected' : ''}${active ? ' active' : ''}`}
        style={{ transition: 'opacity 1.2s ease', opacity: leaving ? 0.35 : 1 }}
        onClick={handleClick}
        onContextMenu={(e) => { e.preventDefault(); onToggleSelect(tx.id); }}
      >
        <div className="tx-check">
          <input
            type="checkbox"
            aria-label={`Select ${name}`}
            checked={selected}
            readOnly
            onClick={(e) => {
              e.stopPropagation();
              if (e.shiftKey && onSelectGesture) onSelectGesture(tx.id, 'range');
              else onToggleSelect(tx.id);
            }}
          />
        </div>
        <div className="tx-icon">
          {isAccountTransfer(tx) && !debt ? (
            // A transfer has no merchant: show the bank it left and the bank it went to.
            <TransferBankIcon
              from={{ name: tx.fromAccountName, provider: tx.fromAccountProvider }}
              to={{ name: tx.toAccountName, provider: tx.toAccountProvider }}
            />
          ) : (
            <span className="tx-initial" style={{ background: tile.bg, color: tile.fg, fontSize: acronymSize(tile.initial), overflow: 'hidden' }}>
              <WebLogo src={tx.merchantLogoUrl} fallback={isBalanceAdjustment(tx) ? '⚖️' : tile.initial} />
            </span>
          )}
        </div>
        <div className="tx-info">
          <div className="tx-name">{!tx.isReviewed && <span className="tx-review" title="To review" />}{name}</div>
          <div className="tx-meta">{[showPurchaseDate ? dateLong(tx.transactionDate) : null, tx.account, debt ? `🤝 ${debt.debtName ?? 'Debt'}` : null].filter(Boolean).join(' · ')}</div>
          <span className={`chip ${chipClass(tx.category)}`}>{chipLabel(tx.category)}</span>
        </div>
        <div className="tx-col tx-col-account" title={tx.account}>{tx.account}</div>
        <div className="tx-col tx-col-category">
          {isUncategorized(tx.category) ? (
            <button type="button" className="tx-cat-add" onClick={(e) => { e.stopPropagation(); onCategoryClick?.(tx, e.currentTarget.getBoundingClientRect()); }}>+ Category</button>
          ) : (
            <button type="button" className={`chip ${chipClass(tx.category)}`} onClick={(e) => { e.stopPropagation(); onCategoryClick?.(tx, e.currentTarget.getBoundingClientRect()); }}>
              {tx.categoryEmoji && <span className="chip-emoji">{tx.categoryEmoji}</span>}{chipLabel(tx.category)}
            </button>
          )}
        </div>
        {/* One tag, cut to TAG_MAX_CHARS; the rest as "+N" (all names in the tooltip) */}
        <div className="tx-col tx-col-tags" title={rowTags.map((t) => t.label).join(', ') || undefined}>
          {rowTags.slice(0, 1).map((t) => (
            <span key={t.id} className="tx-tag">
              <span className="tx-tag-dot" style={{ background: t.hex || 'var(--accent)' }} />
              {t.label.length > TAG_MAX_CHARS ? `${t.label.slice(0, TAG_MAX_CHARS - 1)}…` : t.label}
            </span>
          ))}
          {rowTags.length > 1 && <span className="tx-tag-more">+{rowTags.length - 1}</span>}
        </div>
        <div className="tx-end">
          <div className={`tx-amount ${credit ? 'credit' : 'debit'}`}>
            {credit ? '+' : ''}{money(amount, currency)}
          </div>
          {/* Item count and chevron in one round button, like a grouped phone notification. Every row keeps this place. */}
          <span className="tx-expand-slot">
            {isBundle && (
              <span className={`tx-expand${open ? ' open' : ''}`} aria-label={`${tx.itemCount} items, ${open ? 'collapse' : 'expand'}`}>
                <span className="bundle-count">{badgeCount(tx.itemCount ?? 0)}</span><Chevron />
              </span>
            )}
          </span>
        </div>
        {!tx.isReviewed && <div className="tx-dot" />}
      </div>

      {isBundle && (
        <div className={`sub-list${open ? ' open' : ''}`}>
          {items === null && !itemsError && <div className="sub-row"><div className="sub-name">Loading…</div></div>}
          {itemsError && <div className="sub-row"><div className="sub-name">Could not load items</div></div>}
          {items?.map((raw) => ({ ...raw, ...itemPatches?.[raw.id] })).map((item) => (
            <div key={item.id} className={`sub-row${activeItemId === item.id ? ' active' : ''}${searchHit ? (searchHit.has(item.id) ? ' search-hit' : ' search-dim') : ''}`} onClick={() => onOpenItem({ item, parent: tx })}>
              <div className="sub-name">{item.name}</div>
              <div className="sub-qty">{qtyLabel(item.quantity, item.unitPrice)}</div>
              {cheaper[item.id] && (
                <span className="sub-save" title={`${plainAmount(cheaper[item.id].saving ?? 0)} cheaper at ${cheaper[item.id].cheapestStoreName}`}>
                  {cheaper[item.id].cheapestStoreName} −{plainAmount(cheaper[item.id].saving ?? 0)}
                </span>
              )}
              <span className={`chip ${chipClass(item.categoryName ?? undefined)} sub-chip`}>{chipLabel(item.categoryName ?? undefined)}</span>
              <div className="sub-amount">{plainAmount(item.amount)}</div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

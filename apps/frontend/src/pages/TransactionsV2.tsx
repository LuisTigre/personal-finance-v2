/**
 * TransactionsV2 — Vixuz Activity page.
 *
 * Route: /transactions-v2
 *
 * Design source of truth: public/mockup.html (same markup and classes, CSS in
 * components/VixuzActivity/activity.css). Data: TransactionsContext (real API),
 * adapted to the mockup by components/VixuzActivity/format.ts. Anything the API
 * does not provide yet stays as in the mockup. The detail sheet edits through
 * the API: tags, category, notes, and name/amount where the API allows them.
 * The global top bar's + offers Add manual / Add from receipt, as on /transactions.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useTransactions } from '../contexts/TransactionsContext';
import { useTags } from '../contexts/TagsContext';
import { useRecurringEvents } from '../contexts/RecurringEventsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { useHeaderActions, useHeaderSetters } from '../contexts/HeaderActionsContext';
import FilterMenu from '../components/Transactions/FilterMenu';
import { debtDetailFields, debtLink, getNumericAmount, mapApiTransactionToTransaction, registrationTime } from '../lib/transactions';
import { inDatePreset } from '../lib/datePresets';
import {
  createTransaction,
  getTransactionDetails,
  listTransactions,
  replaceTransactionItems,
  replaceTransactionTags,
  updateTransactionAccount,
  linkTransactionToDebt,
  unlinkTransactionFromDebt,
  updateTransactionCategory,
  updateTransactionDetails,
  type ApiTransactionItemResponse,
  type CreateTransactionPayload,
} from '../api/transactionService';
import { updateTransactionDescription } from '../api/transactionService-extras';
import { formatMoney } from '../lib/currency';
import type { Transaction } from '../data/transactions';
import TransactionModal from '../components/Transactions/TransactionModal';
import TransactionForm from '../components/Transactions/TransactionForm';
import TransactionSplitForm from '../components/Transactions/TransactionSplitForm';
import { CategoryPicker } from '../components/Transactions/CategoryPicker';
import { TagPicker } from '../components/Transactions/TagPicker';
import { GoalPicker } from '../components/Transactions/GoalPicker';
import ReceiptScanForm from '../components/Transactions/ReceiptScanForm';
import { useBackgroundReceiptScan } from '../contexts/BackgroundReceiptScanContext';
import { clearPendingRetryReceipt } from '../lib/pendingRetryReceipt';
import ActivityRow, { type SubItemOpen } from '../components/VixuzActivity/ActivityRow';
import DetailSheet, { type DetailData, type DetailEditors } from '../components/VixuzActivity/DetailSheet';
import { dateHeader, dateLong, money, txName } from '../components/VixuzActivity/format';
import '../components/VixuzActivity/activity.css';
import EditIcon from '../components/Shared/EditIcon';
import { confirmDialog } from '../components/Shared/confirmDialog';

const svg = (children: React.ReactNode, size?: number, width = 2) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" width={size} height={size}>{children}</svg>
);

/** Bulk actions the API can't do yet (or that need exactly one row) look disabled. */
const OFF: React.CSSProperties = { opacity: 0.4, cursor: 'default' };

type ActiveFilter = { id: string; label: string; type: string };

/**
 * Same rules as /transactions: OR within a filter type, AND across types.
 */
/** itemTags: tags of each receipt line, by parent transaction id (loaded when a tag filter is on). */
/** leaving: rows just marked reviewed, kept under the To review filter for a moment, as on /transactions. */
const DESKTOP_QUERY = '(min-width: 768px)';
function subscribeDesktop(cb: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
/** Same breakpoint as the app's desktop layout (Tailwind `md`). */
function useIsDesktop() {
  return useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP_QUERY).matches, () => false);
}

function passesFilters(tx: Transaction, filters: ActiveFilter[], itemTags: Record<string, Record<string, string[]>> = {}, leaving: Set<string> = new Set()) {
  if (filters.length === 0) return true;
  const byType = new Map<string, ActiveFilter[]>();
  filters.forEach((f) => byType.set(f.type, [...(byType.get(f.type) || []), f]));
  return Array.from(byType.values()).every((group) => group.some((f) => {
    if (f.type === 'tag') {
      if ((tx.tagIds || []).includes(f.id)) return true;
      // A bundle also matches when one of its receipt lines has the tag.
      return Object.values(itemTags[tx.id] || {}).some((tags) => tags.includes(f.id));
    }
    if (f.type === 'date') return inDatePreset(f.id, tx.transactionDate || tx.date);
    if (f.type === 'account') {
      return [tx.accountId, tx.fromAccountId, tx.toAccountId].includes(f.id) || tx.account === f.id;
    }
    if (f.type === 'category') return tx.category === f.id;
    if (f.type === 'type') {
      if (f.id === 'income') return tx.income === true || tx.type === 'INCOME';
      if (f.id === 'expense') return tx.type === 'EXPENSE' || (tx.type !== 'INCOME' && tx.income !== true);
    }
    if (f.type === 'review') {
      if (f.id === 'to-review') return !tx.isReviewed || leaving.has(tx.id);
      if (f.id === 'reviewed') return tx.isReviewed;
    }
    if (f.type === 'recurring') {
      if (f.id === 'is-recurring') return Boolean(tx.isRecurring);
      if (f.id === 'not-recurring') return !tx.isRecurring;
    }
    return true;
  }));
}

/** Server search starts at this many characters (same rule as the API). */
const SEARCH_MIN_CHARS = 2;
const SEARCH_DEBOUNCE_MS = 300;

/** Result of the server search: per transaction id, the receipt lines that matched (null when the transaction itself matched). */
type SearchHits = { term: string; byId: Map<string, string[] | null> };

/**
 * Lower case without accents, so "za" finds "Żabka" and "agua" finds "Água", as on the server.
 * NFD splits most accented letters into letter + mark; ł, đ and ø have no split form.
 */
const NO_SPLIT: Record<string, string> = { ł: 'l', đ: 'd', ø: 'o' };
function fold(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[łđø]/g, (c) => NO_SPLIT[c]);
}

function matches(tx: Transaction, q: string) {
  return fold([tx.merchant, tx.description, tx.account, tx.category].filter(Boolean).join(' ')).includes(fold(q));
}

export default function TransactionsV2() {
  const { groups, loading, error, totals, reloadTransactions, updateTransaction, bulkUpdateTransactions, removeTransaction } = useTransactions();
  const { tags } = useTags();
  const { unmarkOccurrence } = useRecurringEvents();
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const { setOnAddTransaction, setSortConfig, setOnAddFilter, setOnSearch, setOnScanReceipt } = useHeaderSetters();
  const { sortConfig } = useHeaderActions();
  const currency = currentEnvironment?.baseCurrency || 'PLN';

  const [search, setSearch] = useState('');
  /**
   * Server search (debounced): also finds transactions through their receipt lines.
   * While the user keeps typing the same word, the last answer stays until the next arrives,
   * so rows don't flicker (see usableHits).
   */
  const [searchHits, setSearchHits] = useState<SearchHits | null>(null);
  useEffect(() => {
    const term = search.trim();
    if (term.length < SEARCH_MIN_CHARS || !currentEnvironmentId) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      listTransactions(currentEnvironmentId, { q: term })
        .then((res) => {
          if (cancelled) return;
          const byId: SearchHits['byId'] = new Map();
          res.items.forEach((row) => {
            byId.set(row.id, row.matchedOnParent === false ? (row.matchedItemIds ?? []) : null);
          });
          setSearchHits({ term: term.toLowerCase(), byId });
        })
        .catch(() => {
          // Search by receipt lines is extra: on failure the page keeps matching on its own.
          if (!cancelled) setSearchHits(null);
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search, currentEnvironmentId]);
  /** Server hits that fit what is typed now: same term, or the user is still typing it. */
  const usableHits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < SEARCH_MIN_CHARS || !searchHits || !q.startsWith(searchHits.term)) return null;
    return searchHits.byId;
  }, [search, searchHits]);
  /** Filters and sort: same menu, filter types and rules as /transactions. */
  const [filters, setFilters] = useState<ActiveFilter[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const isDesktop = useIsDesktop();
  // Desktop category column: picker for one row
  const [rowCategory, setRowCategory] = useState<{ id: string; anchor: DOMRect } | null>(null);
  /** Rows just marked reviewed stay visible under "To review" for 1.5 s before they go. */
  const [leaving, setLeaving] = useState<Set<string>>(new Set());
  const leaveTimers = useRef<number[]>([]);
  useEffect(() => () => leaveTimers.current.forEach((t) => window.clearTimeout(t)), []);
  const [detail, setDetail] = useState<DetailData | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isAddOpen, setIsAddOpen] = useState(false);
  /** What the open sheet edits: a transaction, or a receipt line of a bundle. */
  const [target, setTarget] = useState<{ kind: 'tx'; id: string } | { kind: 'item'; id: string; parentId: string } | null>(null);
  /** Bulk actions: which picker is open, and a short status shown in the select bar. */
  const [bulkPicker, setBulkPicker] = useState<{ kind: 'category' | 'tags' | 'goal'; anchor: DOMRect } | null>(null);
  /** Small menus in the mockup's sheet style: the + (add) and Split. */
  const [menu, setMenu] = useState<'add' | 'split' | null>(null);
  /** Receipt pop-up: open, and the transaction it attaches to (null = new transaction). */
  const [receipt, setReceipt] = useState<{ open: boolean; txId: string | null }>({ open: false, txId: null });
  /**
   * Receipts registered during this visit. They sit above the purchase-date
   * list, ordered by when they were saved. Leaving the page or refreshing clears it.
   */
  const [freshReceiptIds, setFreshReceiptIds] = useState<string[]>([]);
  /**
   * Add from receipt opens the phone's own camera / files chooser straight away; the pop-up only
   * opens once a photo or file is picked, already reading it.
   */
  const receiptPicker = useRef<HTMLInputElement>(null);
  const receiptPickerTarget = useRef<string | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const pickReceipt = useCallback((txId: string | null) => {
    receiptPickerTarget.current = txId;
    // Called right inside the tap, so the browser lets the chooser open.
    receiptPicker.current?.click();
  }, []);
  const listRef = useRef<HTMLDivElement>(null);
  const { state: scan, start: startScan, reset: resetScan, notifyMinimized } = useBackgroundReceiptScan();
  const scanStatusRef = useRef(scan.status);
  const [splitTx, setSplitTx] = useState<Transaction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** Receipt-line edits, applied over the rows' cached items. */
  const [itemPatches, setItemPatches] = useState<Record<string, Partial<ApiTransactionItemResponse>>>({});
  const selectMode = selected.size > 0;

  // Global top bar (+) → New Transaction pop-up
  useEffect(() => {
    setOnAddTransaction(() => setMenu('add'));
    return () => setOnAddTransaction(undefined);
  }, [setOnAddTransaction]);

  // Desktop: the app header's search, filter menu and "Scan receipt" drive this page.
  useEffect(() => {
    setOnAddFilter((f) => setFilters((prev) => (prev.some((x) => x.label === f.label) ? prev : [...prev, f as ActiveFilter])));
    setOnSearch((q) => setSearch(q));
    setOnScanReceipt(() => { setMenu(null); pickReceipt(null); });
    return () => {
      setOnAddFilter(undefined);
      setOnSearch(undefined);
      setOnScanReceipt(undefined);
    };
  }, [setOnAddFilter, setOnSearch, setOnScanReceipt, pickReceipt]);

  useEffect(() => { scanStatusRef.current = scan.status; }, [scan.status]);

  // A receipt scanned in the background reopens the pop-up for review when it is done.
  const receiptOpen = receipt.open || scan.status === 'done';

  const handleProcessInBackground = useCallback((file: File, accountId: string) => {
    startScan(file, accountId);
    // A fast scan finishes in place; a slow one moves to the background toast.
    window.setTimeout(() => {
      if (scanStatusRef.current === 'processing') {
        notifyMinimized();
        setReceipt((current) => ({ open: false, txId: current.txId }));
      }
    }, 5000);
  }, [startScan, notifyMinimized]);

  const handleSaveNew = useCallback(async (data: CreateTransactionPayload) => {
    if (!currentEnvironmentId) throw new Error('No active environment selected');
    await createTransaction(currentEnvironmentId, data);
    await reloadTransactions();
    setIsAddOpen(false);
  }, [currentEnvironmentId, reloadTransactions]);

  const allTx = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  // ── Tag filter over receipt lines ──
  // Line tags are only in the transaction details, so they are fetched (once per bundle)
  // when a tag filter is on, and kept in step with edits made in the detail sheet.
  const [itemTags, setItemTags] = useState<Record<string, Record<string, string[]>>>({});
  const requestedItemTags = useRef(new Set<string>());
  const tagFilterOn = filters.some((f) => f.type === 'tag');
  const bundleIds = useMemo(
    () => allTx.filter((tx) => tx.isItemized && (tx.itemCount ?? 0) > 0 && !tx.recurringOccurrenceId).map((tx) => tx.id),
    [allTx],
  );
  const itemTagsPending = tagFilterOn && bundleIds.some((id) => !(id in itemTags));

  useEffect(() => {
    if (!tagFilterOn || !currentEnvironmentId) return;
    const requested = requestedItemTags.current;
    const todo = bundleIds.filter((id) => !requested.has(id));
    if (todo.length === 0) return;
    todo.forEach((id) => requested.add(id));
    let cancelled = false;
    const queue = [...todo];
    const worker = async () => {
      for (let id = queue.shift(); id; id = queue.shift()) {
        let lines: Record<string, string[]> = {};
        try {
          const details = await getTransactionDetails(currentEnvironmentId, id);
          lines = Object.fromEntries((details.items || []).map((item) => [item.id, item.tagIds ?? []]));
        } catch (e) {
          console.error('Failed to load receipt lines for the tag filter:', e);
          requested.delete(id);
        }
        if (cancelled) return;
        setItemTags((prev) => ({ ...prev, [id]: lines }));
      }
    };
    // A few requests at a time.
    void Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
    return () => {
      cancelled = true;
      queue.forEach((id) => requested.delete(id));
    };
  }, [tagFilterOn, bundleIds, currentEnvironmentId]);

  const visibleGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    // Search: the page's own match as before, or a server hit (which also looks inside receipt lines).
    const items = allTx.filter((tx) => (!q || matches(tx, q) || Boolean(usableHits?.has(tx.id))) && passesFilters(tx, filters, itemTags, leaving));
    const fresh = new Set(freshReceiptIds);
    const pinned = sortConfig?.key === 'amount' ? [] : items.filter((tx) => fresh.has(tx.id));
    const rest = sortConfig?.key === 'amount' ? items : items.filter((tx) => !fresh.has(tx.id));
    const purchaseTime = (tx: Transaction) => {
      const value = new Date(tx.transactionDate || tx.date).getTime();
      return Number.isNaN(value) ? 0 : value;
    };
    pinned.sort((a, b) => {
      const byRegistration = registrationTime(b) - registrationTime(a);
      if (byRegistration !== 0) return byRegistration;
      return freshReceiptIds.indexOf(a.id) - freshReceiptIds.indexOf(b.id);
    });
    rest.sort((a, b) => {
      if (sortConfig?.key === 'amount') {
        const diff = getNumericAmount(a) - getNumericAmount(b);
        return sortConfig.direction === 'desc' ? -diff : diff;
      }
      const diff = purchaseTime(a) - purchaseTime(b);
      return (sortConfig?.key === 'date' ? sortConfig.direction : 'desc') === 'desc' ? -diff : diff;
    });
    // Sorted by amount: one flat list, as on /transactions.
    if (sortConfig?.key === 'amount') {
      return items.length ? [{ key: 'sorted', label: `Sorted by ${sortConfig.label}`, items }] : [];
    }
    const thisYear = new Date().getFullYear();
    const purchaseLabel = (tx: Transaction) => {
      const d = new Date(tx.transactionDate || tx.date);
      const valid = !Number.isNaN(d.getTime());
      return valid
        ? `${dateHeader(tx.transactionDate || tx.date)}${d.getFullYear() !== thisYear ? `, ${d.getFullYear()}` : ''}`
        : tx.date || 'Other';
    };
    // Just-saved receipts stay above the purchase-date groups, newest registration first.
    // Each header still names the purchase date on the receipt.
    const freshGroups = pinned.map((tx) => ({
      key: `fresh:${tx.id}`,
      label: `Just added · ${purchaseLabel(tx)}`,
      items: [tx],
    }));
    // One group per calendar day, keyed by the day itself: labels like "Mon, Nov 30"
    // repeat across years, and a repeated key makes React keep stale rows.
    const byDay = new Map<string, { key: string; label: string; items: Transaction[] }>();
    rest.forEach((tx) => {
      const d = new Date(tx.transactionDate || tx.date);
      const valid = !Number.isNaN(d.getTime());
      const key = valid ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` : `other:${tx.date}`;
      let group = byDay.get(key);
      if (!group) {
        group = { key, label: purchaseLabel(tx), items: [] };
        byDay.set(key, group);
      }
      group.items.push(tx);
    });
    return [...freshGroups, ...Array.from(byDay.values())];
  }, [allTx, search, usableHits, filters, sortConfig, itemTags, leaving, freshReceiptIds]);

  /** Bundles the user opened, so a row hidden by a search comes back as it was. */
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());
  const rememberOpen = useCallback((id: string, isOpen: boolean) => {
    setOpenRows((prev) => {
      const next = new Set(prev);
      if (isOpen) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  /** Rows shown only because receipt lines matched: those line ids (the row opens and highlights them). */
  const itemOnlyHits = useCallback((tx: Transaction): string[] | null => {
    const q = search.trim().toLowerCase();
    if (!usableHits || matches(tx, q)) return null;
    const ids = usableHits.get(tx.id);
    return ids && ids.length > 0 ? ids : null;
  }, [search, usableHits]);

  function addFilter(f: ActiveFilter) {
    setFilters((prev) => (prev.some((x) => x.label === f.label) ? prev : [...prev, f]));
  }

  function similarTo(tx: Transaction) {
    const name = txName(tx).toLowerCase();
    return allTx
      .filter((o) => o.id !== tx.id && txName(o).toLowerCase() === name)
      .slice(0, 2)
      .map((o) => ({
        id: o.id,
        name: txName(o),
        date: new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(new Date(o.transactionDate || o.date)),
        amount: o.amountValue ?? 0,
        currency: o.currency || currency,
        emoji: o.categoryEmoji,
      }));
  }

  function closeDetail() {
    setDetail(null);
    setTarget(null);
  }

  function openTx(tx: Transaction) {
    const title = txName(tx);
    setTarget({ kind: 'tx', id: tx.id });
    setDetail({
      key: `tx:${tx.id}`,
      kind: 'tx',
      title,
      meta: [tx.description && tx.description !== title ? tx.description : null, tx.account].filter(Boolean).join(' · '),
      amount: tx.amountValue ?? 0,
      currency: tx.currency || currency,
      isCredit: tx.income || debtLink(tx)?.side === 'borrow',
      date: dateLong(tx.transactionDate),
      category: tx.category,
      categoryId: tx.categoryId,
      categoryEmoji: tx.categoryEmoji,
      account: tx.account,
      accountId: tx.accountId,
      accountProvider: tx.accountProvider,
      ...debtDetailFields(tx),
      accountNote: tx.isItemized && tx.itemCount ? `Applies to all ${tx.itemCount} items — paid as one transaction` : undefined,
      merchant: title,
      merchantAcronym: tx.merchantAcronym,
      merchantLogoUrl: tx.merchantLogoUrl,
      merchantPrimaryColor: tx.merchantPrimaryColor,
      merchantSecondaryColor: tx.merchantSecondaryColor,
      merchantRaw: tx.merchantRaw,
      storeId: tx.storeId,
      merchantVerified: tx.merchantVerified,
      tagIds: tx.tagIds || [],
      goalId: tx.goalId,
      name: tx.description || '',
      notes: tx.description || '',
      // The title is the merchant. The description is edited as the note.
      nameEditable: false,
      // An itemized total is the sum of its lines.
      amountEditable: !tx.isItemized,
      notesEditable: true,
      similar: similarTo(tx),
    });
  }

  function openItem({ item, parent }: SubItemOpen) {
    const parentName = txName(parent);
    setTarget({ kind: 'item', id: item.id, parentId: parent.id });
    setDetail({
      key: `item:${parent.id}:${item.id}`,
      kind: 'item',
      title: item.name,
      meta: [parentName, parent.account].filter(Boolean).join(' · '),
      amount: item.amount,
      currency: parent.currency || currency,
      isCredit: false,
      date: dateLong(parent.transactionDate),
      category: item.categoryName ?? undefined,
      categoryId: item.categoryId ?? undefined,
      categoryEmoji: item.categoryEmoji ?? undefined,
      account: parent.account,
      accountId: parent.accountId,
      accountProvider: parent.accountProvider,
      accountNote: parent.itemCount ? `Applies to all ${parent.itemCount} items — paid as one transaction` : 'Applies to the whole receipt — paid as one transaction',
      merchant: parentName,
      merchantAcronym: parent.merchantAcronym,
      merchantLogoUrl: parent.merchantLogoUrl,
      merchantPrimaryColor: parent.merchantPrimaryColor,
      merchantSecondaryColor: parent.merchantSecondaryColor,
      merchantRaw: parent.merchantRaw,
      storeId: parent.storeId,
      merchantVerified: parent.merchantVerified,
      tagIds: item.tagIds ?? [],
      goalId: parent.goalId,
      name: item.name,
      notes: item.note ?? '',
      nameEditable: true,
      amountEditable: true,
      // Item notes are only writable by replacing every line of the receipt.
      notesEditable: false,
      similar: [],
    });
  }

  const patchDetail = (patch: Partial<DetailData>) => setDetail((d) => (d ? { ...d, ...patch } : d));
  const patchItem = (id: string, patch: Partial<ApiTransactionItemResponse>) =>
    setItemPatches((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const editors: DetailEditors = {
    async onTags(tagIds) {
      if (!target || !currentEnvironmentId) return;
      if (target.kind === 'tx') await updateTransaction(target.id, { tagIds });
      else {
        await replaceTransactionTags(currentEnvironmentId, target.id, tagIds);
        patchItem(target.id, { tagIds });
        const { id, parentId } = target;
        setItemTags((prev) => (prev[parentId] ? { ...prev, [parentId]: { ...prev[parentId], [id]: tagIds } } : prev));
      }
      patchDetail({ tagIds });
    },
    async onCategory(label, emoji, cls, categoryId) {
      if (!target || !currentEnvironmentId || !categoryId) return;
      if (target.kind === 'tx') {
        await updateTransaction(target.id, { category: label, categoryEmoji: emoji, categoryClass: cls, categoryId });
      } else {
        await updateTransactionCategory(currentEnvironmentId, target.id, categoryId);
        patchItem(target.id, { categoryId, categoryName: label, categoryEmoji: emoji });
      }
      patchDetail({ category: label, categoryEmoji: emoji, categoryId });
    },
    async onMerchant(name, acronym, logoUrl, primaryColor, secondaryColor) {
      if (!target || !currentEnvironmentId) return;
      const id = target.kind === 'tx' ? target.id : target.parentId;
      const saved = await updateTransactionDetails(currentEnvironmentId, id, { merchant: name, acronym, logoUrl, primaryColor, secondaryColor });
      const merchant = saved.merchant?.trim() || name;
      const merchantAcronym = saved.merchantAcronym?.trim() || undefined;
      const merchantLogoUrl = saved.merchantLogoUrl?.trim() || undefined;
      const merchantPrimaryColor = saved.merchantPrimaryColor?.trim() || undefined;
      const merchantSecondaryColor = saved.merchantSecondaryColor?.trim() || undefined;
      const merchantRaw = saved.merchantRaw?.trim() || undefined;
      const storeId = saved.storeId || undefined;
      const merchantVerified = Boolean(saved.merchantVerified);
      const store = { merchantRaw, storeId, merchantVerified };
      updateTransaction(id, { merchant, merchantAcronym, merchantLogoUrl, merchantPrimaryColor, merchantSecondaryColor, ...store });
      patchDetail(target.kind === 'tx'
        ? { merchant, merchantAcronym, merchantLogoUrl, merchantPrimaryColor, merchantSecondaryColor, ...store, title: merchant }
        : { merchant, merchantAcronym, merchantLogoUrl, merchantPrimaryColor, merchantSecondaryColor, ...store });
    },
    async onDetails(patch) {
      if (!target || !currentEnvironmentId) return;
      await updateTransactionDetails(currentEnvironmentId, target.id, patch);
      if (target.kind === 'tx') {
        updateTransaction(target.id, {
          ...(patch.description != null ? { description: patch.description } : {}),
          ...(patch.amount != null ? { amountValue: patch.amount, amount: formatMoney(patch.amount, detail?.currency || currency, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) } : {}),
        });
      } else {
        patchItem(target.id, {
          ...(patch.description != null ? { name: patch.description } : {}),
          ...(patch.amount != null ? { amount: patch.amount } : {}),
        });
        // The bundle's total follows its lines.
        if (patch.amount != null) void reloadTransactions({ silent: true });
      }
      patchDetail({
        ...(patch.description != null ? { name: patch.description, ...(target.kind === 'item' ? { title: patch.description } : {}) } : {}),
        ...(patch.amount != null ? { amount: patch.amount } : {}),
      });
    },
    onGoal(goalId) {
      if (!target) return;
      // Goal links live in the app only (no API), as on /transactions; an item links its receipt.
      updateTransaction(target.kind === 'tx' ? target.id : target.parentId, { goalId });
      patchDetail({ goalId });
    },
    async onAccount({ id, name, provider }) {
      if (!target || !currentEnvironmentId) return;
      // Saved on the server (balances move with it). A receipt line moves its whole receipt.
      const txId = target.kind === 'tx' ? target.id : target.parentId;
      const before = allTx.find((tx) => tx.id === txId);
      updateTransaction(txId, { accountId: id, account: name, accountProvider: provider });
      patchDetail({ accountId: id, account: name, accountProvider: provider });
      try {
        await updateTransactionAccount(currentEnvironmentId, txId, id);
      } catch (e) {
        // Refused (transfer, other currency, closed account…): back to the account it had.
        const previous = { accountId: before?.accountId, account: before?.account, accountProvider: before?.accountProvider };
        updateTransaction(txId, previous);
        patchDetail(previous);
        throw e;
      }
    },
    async onDebt(choice) {
      if (!target || target.kind !== 'tx' || !currentEnvironmentId) return;
      const saved = choice
        ? await linkTransactionToDebt(currentEnvironmentId, target.id, choice)
        : await unlinkTransactionFromDebt(currentEnvironmentId, target.id);
      const next = mapApiTransactionToTransaction(saved, currency);
      updateTransaction(target.id, {
        type: next.type,
        income: next.income,
        fromAccountId: next.fromAccountId,
        toAccountId: next.toAccountId,
        fromAccountName: next.fromAccountName,
        toAccountName: next.toAccountName,
        fromAccountProvider: next.fromAccountProvider,
        toAccountProvider: next.toAccountProvider,
      });
      patchDetail({ ...debtDetailFields(next), isCredit: next.income || debtLink(next)?.side === 'borrow' });
      // Spent and Income totals leave out what pays or borrows a debt.
      void reloadTransactions({ silent: true });
    },
    async onNotes(notes) {
      if (!target || target.kind !== 'tx' || !currentEnvironmentId) return;
      await updateTransactionDescription(currentEnvironmentId, target.id, notes);
      updateTransaction(target.id, { description: notes });
      patchDetail({ notes });
    },
  };

  // ── Bulk actions ──
  const selectedTxs = allTx.filter((tx) => selected.has(tx.id));
  // Projected recurring occurrences are not stored transactions.
  const storedIds = selectedTxs.filter((tx) => !tx.recurringOccurrenceId).map((tx) => tx.id);
  const single = selectedTxs.length === 1 ? selectedTxs[0] : null;

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice((m) => (m === message ? null : m)), 2500);
  }

  function finish(message: string) {
    setSelected(new Set());
    setBulkPicker(null);
    flash(message);
  }

  async function bulk(label: string, action: () => Promise<unknown>) {
    setNotice('Saving…');
    try {
      await action();
      return true;
    } catch (e) {
      console.error(`Bulk ${label} failed:`, e);
      flash(`Could not ${label}`);
      void reloadTransactions({ silent: true });
      return false;
    }
  }

  async function bulkCategory(label: string, emoji: string, cls: string, categoryId?: string) {
    setBulkPicker(null);
    if (!categoryId || storedIds.length === 0) return;
    const ids = storedIds;
    if (await bulk('change category', () => Promise.all(ids.map((id) =>
      updateTransaction(id, { category: label, categoryEmoji: emoji, categoryClass: cls, categoryId }))))) {
      finish(`Category set on ${ids.length}`);
    }
  }

  const bulkTagState = (tagId: string) => {
    const withTag = selectedTxs.filter((tx) => (tx.tagIds || []).includes(tagId)).length;
    return withTag === 0 ? 'none' : withTag === selectedTxs.length ? 'all' : 'some';
  };

  async function bulkToggleTag(tagId: string) {
    const removing = bulkTagState(tagId) === 'all';
    const targets = selectedTxs.filter((tx) => !tx.recurringOccurrenceId);
    await bulk('update tags', () => Promise.all(targets.map((tx) => {
      const current = tx.tagIds || [];
      const next = removing ? current.filter((t) => t !== tagId) : (current.includes(tagId) ? current : [...current, tagId]);
      return next === current ? Promise.resolve() : updateTransaction(tx.id, { tagIds: next });
    })));
    setNotice(null);
  }

  async function bulkClearTags() {
    const targets = selectedTxs.filter((tx) => !tx.recurringOccurrenceId && (tx.tagIds || []).length > 0);
    await bulk('clear tags', () => Promise.all(targets.map((tx) => updateTransaction(tx.id, { tagIds: [] }))));
    setNotice(null);
  }

  async function bulkReviewed() {
    const ids = storedIds;
    if (ids.length === 0) return;
    if (filters.some((f) => f.type === 'review' && f.id === 'to-review')) {
      setLeaving((prev) => new Set([...prev, ...ids]));
      leaveTimers.current.push(window.setTimeout(() => {
        setLeaving((prev) => {
          const next = new Set(prev);
          ids.forEach((id) => next.delete(id));
          return next;
        });
      }, 1500));
    }
    bulkUpdateTransactions(ids, { isReviewed: true });
    finish(`Marked ${ids.length} as reviewed`);
  }

  async function bulkDelete() {
    const count = selectedTxs.length;
    if (count === 0) return;
    if (!(await confirmDialog({ title: `Delete ${count} transaction${count === 1 ? '' : 's'}?`, message: 'This cannot be undone.' }))) return;
    const occurrences = selectedTxs.filter((tx) => tx.recurringOccurrenceId && tx.recurringEventId);
    occurrences.forEach((tx) => unmarkOccurrence(tx.recurringEventId!, tx.recurringOccurrenceId!));
    const ids = storedIds;
    const results = await Promise.allSettled(ids.map((id) => removeTransaction(id)));
    const failed = results.filter((r) => r.status === 'rejected').length;
    setSelected(new Set());
    flash(failed ? `Could not delete ${failed} of ${count}` : `Deleted ${count}`);
  }

  function bulkEdit() {
    if (!single) return;
    setSelected(new Set());
    openTx(single);
  }

  function bulkSplit() {
    if (!single || single.recurringOccurrenceId) return;
    setMenu('split');
  }

  function bulkGoal(goalId: string | undefined) {
    setBulkPicker(null);
    const targets = selectedTxs.filter((tx) => !tx.recurringOccurrenceId);
    // Goal links live in the app only (no API), as on /transactions.
    targets.forEach((tx) => updateTransaction(tx.id, { goalId }));
    finish(goalId ? `Goal linked to ${targets.length}` : `Goal removed from ${targets.length}`);
  }

  async function splitEvenly(tx: Transaction) {
    setMenu(null);
    if (!currentEnvironmentId) return;
    const total = Math.abs(tx.amountValue ?? 0);
    if (!(total > 0)) { flash('This transaction cannot be split evenly'); return; }
    const half = Number((total / 2).toFixed(2));
    const rest = Number((total - half).toFixed(2));
    const name = txName(tx);
    if (await bulk('split', () => replaceTransactionItems(currentEnvironmentId, tx.id, {
      items: [
        { name: `${name} A`, categoryId: tx.categoryId || undefined, amount: half },
        { name: `${name} B`, categoryId: tx.categoryId || undefined, amount: rest },
      ],
    }).then(() => reloadTransactions()))) {
      finish('Split evenly');
    }
  }

  function openReceipt(txId: string | null) {
    setMenu(null);
    pickReceipt(txId);
  }

  /** Detail sheet's Upload receipt: the sheet closes, the receipt pop-up attaches to that transaction. */
  const receiptTarget = target?.kind === 'tx' ? allTx.find((tx) => tx.id === target.id) : undefined;
  const uploadReceiptFromDetail = receiptTarget && !receiptTarget.recurringOccurrenceId
    ? () => { const id = receiptTarget.id; closeDetail(); openReceipt(id); }
    : undefined;

  function closeReceipt() {
    clearPendingRetryReceipt();
    // Closing a finished background scan discards its draft (otherwise it would reopen).
    if (scan.status === 'done') resetScan();
    setReceipt({ open: false, txId: null });
    setReceiptFile(null);
  }

  // Last row clicked for selection: Shift+click selects from here.
  const selectAnchor = useRef<string | null>(null);
  const visibleIds = useMemo(() => visibleGroups.flatMap((g) => g.items.map((tx) => tx.id)), [visibleGroups]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));

  function selectGesture(id: string, mode: 'toggle' | 'range') {
    const from = selectAnchor.current ? visibleIds.indexOf(selectAnchor.current) : -1;
    const to = visibleIds.indexOf(id);
    if (mode === 'range' && from >= 0 && to >= 0) {
      const [a, b] = from < to ? [from, to] : [to, from];
      setSelected((prev) => new Set([...prev, ...visibleIds.slice(a, b + 1)]));
    } else {
      toggleSelect(id);
    }
    selectAnchor.current = id;
  }

  // Desktop shortcuts: Ctrl/Cmd+A selects every visible row, Esc clears the selection.
  useEffect(() => {
    if (!isDesktop) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelected(new Set(visibleIds));
      } else if (e.key === 'Escape') {
        setSelected((prev) => (prev.size ? new Set() : prev));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isDesktop, visibleIds]);

  function toggleSelect(id: string) {
    selectAnchor.current = id;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  const net = totals?.net ?? 0;

  return (
    <div className="flex-1 min-h-0 w-full h-full overflow-hidden">
      <div className="vx-activity">
        <div className="shell">
          {/* ── SUMMARY ── */}
          <div className="summary">
            <div className="stat"><div className="stat-label">Income</div><div className="stat-value income">{money(totals?.totalIncome ?? 0, currency, 0)}</div></div>
            <div className="summary-divider" />
            <div className="stat"><div className="stat-label">Spent</div><div className="stat-value spent">{money(totals?.totalExpense ?? 0, currency, 0)}</div></div>
            <div className="summary-divider" />
            <div className="stat"><div className="stat-label">Balance</div><div className={`stat-value ${net >= 0 ? 'income' : 'spent'}`}>{net < 0 ? '−' : ''}{money(net, currency, 0)}</div></div>
          </div>

          {/* ── SEARCH ── */}
          <div className="search-wrap">
            <div className="search-bar">
              <span className="search-icon">{svg(<><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></>, 15)}</span>
              <input type="text" placeholder="Search transactions…" value={search} onChange={(e) => setSearch(e.target.value)} />
              <div style={{ position: 'relative' }}>
                <button
                  className="filter-btn"
                  aria-label="Filters"
                  style={filterOpen || filters.length > 0 || sortConfig ? { color: 'var(--accent)' } : undefined}
                  onClick={() => setFilterOpen((v) => !v)}
                >
                  {svg(<><line x1="4" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="11" y1="18" x2="13" y2="18"/></>, 17)}
                </button>
                {filterOpen && (
                  <div className="absolute top-full right-0 mt-1 z-[1000] w-[min(15rem,calc(100vw-1.5rem))]">
                    <FilterMenu onClose={() => setFilterOpen(false)} onSelect={(f) => { addFilter(f); setFilterOpen(false); }} />
                  </div>
                )}
              </div>
            </div>
          </div>

          {(filters.length > 0 || sortConfig) && (
            <div className="tags-list" style={{ padding: '0 10px 10px' }}>
              {filters.map((f) => (
                <div key={f.id} className="tag-chip active selected-tag" onClick={() => setFilters((prev) => prev.filter((x) => x.id !== f.id))}>
                  <span style={{ color: 'var(--text-muted)', textTransform: 'capitalize' }}>{f.type === 'review' ? 'Status' : f.type}:</span> {f.label}
                  <span aria-label={`Remove ${f.label}`} style={{ marginLeft: 2, color: 'var(--text-muted)', fontSize: 13, lineHeight: 1 }}>×</span>
                </div>
              ))}
              {sortConfig && (
                <div className="tag-chip active selected-tag" onClick={() => setSortConfig(null)}>
                  <span style={{ color: 'var(--text-muted)' }}>Sort:</span> {sortConfig.label}
                  <span aria-label="Remove sort" style={{ marginLeft: 2, color: 'var(--text-muted)', fontSize: 13, lineHeight: 1 }}>×</span>
                </div>
              )}
              {filters.length + (sortConfig ? 1 : 0) > 1 && (
                <button className="add-tag-btn" onClick={() => { setFilters([]); setSortConfig(null); }}>Clear all</button>
              )}
            </div>
          )}

          {/* ── LIST ── */}
          <div ref={listRef} className={`tx-list${selectMode ? ' select-mode' : ''}`}>
            {isDesktop && visibleIds.length > 0 && (
              <div className="desk-colhead">
                <label className="desk-colhead-check" title="Select all · Ctrl/⌘-click to pick rows · Shift-click for a range">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allVisibleSelected}
                    ref={(el) => { if (el) el.indeterminate = selectMode && !allVisibleSelected; }}
                    onChange={() => setSelected(allVisibleSelected ? new Set() : new Set(visibleIds))}
                  />
                </label>
                <span className="desk-colhead-name">{selectMode ? `${selected.size} selected` : 'Merchant'}</span>
                <span className="tx-col tx-col-account">Account</span>
                <span className="tx-col tx-col-category">Category</span>
                <span className="tx-col tx-col-tags">Tags</span>
                <span className="desk-colhead-amount">Amount</span>
              </div>
            )}
            {loading && groups.length === 0 && <div className="date-header">Loading…</div>}
            {itemTagsPending && <div className="date-header">Searching receipt items…</div>}
            {!loading && error && <div className="date-header">{error}</div>}
            {!loading && !error && !itemTagsPending && visibleGroups.length === 0 && (
              <div className="date-header">{search || filters.length ? 'No matching transactions' : 'No transactions yet'}</div>
            )}
            {visibleGroups.map((g) => (
              <div key={g.key}>
                <div className="date-header">{g.label}</div>
                {g.items.map((tx) => (
                  <ActivityRow
                    key={tx.id}
                    tx={tx}
                    environmentId={currentEnvironmentId}
                    selected={selected.has(tx.id)}
                    selectMode={selectMode}
                    onOpen={openTx}
                    onOpenItem={openItem}
                    onToggleSelect={toggleSelect}
                    onSelectGesture={isDesktop ? selectGesture : undefined}
                    onCategoryClick={(row, anchor) => { if (!row.recurringOccurrenceId) setRowCategory({ id: row.id, anchor }); }}
                    itemPatches={itemPatches}
                    leaving={leaving.has(tx.id)}
                    showPurchaseDate={g.key.startsWith('fresh:')}
                    active={isDesktop && target?.kind === 'tx' && target.id === tx.id}
                    activeItemId={isDesktop && target?.kind === 'item' && target.parentId === tx.id ? target.id : null}
                    searchItemIds={itemOnlyHits(tx)}
                    defaultOpen={openRows.has(tx.id)}
                    onOpenChange={rememberOpen}
                  />
                ))}
              </div>
            ))}
          </div>

          {/* ── SELECT PANEL ── */}
          <div className={`select-panel${selectMode ? ' show' : ''}`}>
            <div className="select-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button className="select-close" onClick={() => setSelected(new Set())}>{svg(<><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>, 18, 2.5)}</button>
                <span className="select-count">{notice || `${selected.size} selected`}</span>
              </div>
              <button
                onClick={() => setSelected(new Set(visibleGroups.flatMap((g) => g.items.map((tx) => tx.id))))}
                style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              >
                Select all
              </button>
            </div>
            {/* Wired: Category, Tags, Mark Reviewed, Delete (via the API); Split and Edit details
                for one selected transaction. Goal links stay in the app (no API), as on /transactions.
                Set Recurring: no API yet, as in the mockup. */}
            <div className="action-grid">
              <div className="action-btn" style={OFF}>{svg(<><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/></>)} Set Recurring</div>
              <div className="action-btn" onClick={(e) => setBulkPicker({ kind: 'category', anchor: e.currentTarget.getBoundingClientRect() })}>{svg(<><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>)} Category</div>
              <div className="action-btn" style={single ? undefined : OFF} onClick={bulkSplit}>{svg(<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>)} Split</div>
              <div className="action-btn" style={single ? undefined : OFF} onClick={bulkEdit}><EditIcon /> Edit details</div>
              <div className="action-btn" onClick={(e) => setBulkPicker({ kind: 'tags', anchor: e.currentTarget.getBoundingClientRect() })}>{svg(<><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></>)} Tags</div>
              <div className="action-btn" onClick={(e) => setBulkPicker({ kind: 'goal', anchor: e.currentTarget.getBoundingClientRect() })}>{svg(<><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></>)} Goal</div>
              <div className="action-btn" style={{ gridColumn: '1/3' }} onClick={() => { void bulkReviewed(); }}>{svg(<><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></>)} Mark Reviewed</div>
              <div className="action-btn danger" onClick={() => { void bulkDelete(); }}>{svg(<><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/></>)} Delete</div>
            </div>
          </div>

          {notice && !selectMode && (
            <div style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: 'calc(84px + env(safe-area-inset-bottom))', zIndex: 96, background: 'var(--surface2)', border: '1px solid var(--border2)', color: 'var(--text)', fontSize: 12, fontWeight: 600, padding: '8px 14px', borderRadius: 999, whiteSpace: 'nowrap' }}>
              {notice}
            </div>
          )}

          {bulkPicker?.kind === 'tags' && (
            <TagPicker
              anchorRect={bulkPicker.anchor}
              selectedTagIds={tags.filter((t) => bulkTagState(t.id) === 'all').map((t) => t.id)}
              partialTagIds={tags.filter((t) => bulkTagState(t.id) === 'some').map((t) => t.id)}
              onToggle={(tagId) => { void bulkToggleTag(tagId); }}
              onClearAll={() => { void bulkClearTags(); }}
              onClose={() => setBulkPicker(null)}
            />
          )}

          {bulkPicker?.kind === 'goal' && (
            <GoalPicker anchorRect={bulkPicker.anchor} onClose={() => setBulkPicker(null)} onSelect={bulkGoal} />
          )}

          {menu && (
            <div className="sheet-backdrop open" onClick={(e) => { if (e.target === e.currentTarget) setMenu(null); }}>
              <div className="sheet">
                <div className="sheet-handle" />
                <div className="sheet-header">
                  <div className="sheet-title">{menu === 'add' ? 'Add transaction' : 'Split'}</div>
                  <div className="sheet-actions">
                    <button className="sheet-action" onClick={() => setMenu(null)}>{svg(<><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>, undefined, 2.5)}</button>
                  </div>
                </div>
                <div className="sheet-sep" />
                <div className="sheet-section">
                  {menu === 'add' ? (
                    <>
                  <div className="goal-row" style={{ cursor: 'pointer', marginBottom: 6 }} onClick={() => { setMenu(null); setIsAddOpen(true); }}><div className="goal-emoji">➕</div><div className="goal-label">Add manual</div></div>
                  <div className="goal-row" style={{ cursor: 'pointer', marginBottom: 6 }} onClick={() => openReceipt(null)}><div className="goal-emoji">📷</div><div className="goal-label">Add from receipt</div></div>
                    </>
                  ) : single && (
                    <>
                  <div className="goal-row" style={{ cursor: 'pointer', marginBottom: 6 }} onClick={() => { setMenu(null); setSplitTx(single); }}><div className="goal-emoji">✂️</div><div className="goal-label">Custom split</div></div>
                  <div className="goal-row" style={{ cursor: 'pointer', marginBottom: 6 }} onClick={() => { void splitEvenly(single); }}><div className="goal-emoji">➗</div><div className="goal-label">Split evenly</div></div>
                  <div className="goal-row" style={{ cursor: 'pointer', marginBottom: 6 }} onClick={() => openReceipt(single.id)}><div className="goal-emoji">📷</div><div className="goal-label">Upload receipt</div></div>
                    </>
                  )}
                </div>
                <div className="sheet-bottom-pad" />
              </div>
            </div>
          )}

          {rowCategory && (
            <CategoryPicker
              anchorRect={rowCategory.anchor}
              selectedCategoryId={allTx.find((tx) => tx.id === rowCategory.id)?.categoryId}
              onClose={() => setRowCategory(null)}
              onSelect={(label, emoji, cls, categoryId) => {
                const id = rowCategory.id;
                setRowCategory(null);
                if (categoryId) {
                  void updateTransaction(id, { category: label, categoryEmoji: emoji, categoryClass: cls, categoryId })
                    .catch((e) => { console.error('Failed to change category:', e); setNotice('Could not change category'); });
                }
              }}
            />
          )}

          {bulkPicker?.kind === 'category' && (
            <CategoryPicker anchorRect={bulkPicker.anchor} onClose={() => setBulkPicker(null)} onSelect={(label, emoji, cls, categoryId) => { void bulkCategory(label, emoji, cls, categoryId); }} />
          )}

          {!isDesktop && <DetailSheet key={detail?.key ?? 'none'} data={detail} editors={editors} onClose={closeDetail} onUploadReceipt={uploadReceiptFromDetail} />}
        </div>

        {/* Desktop: the detail is the right-hand panel, as on /transactions */}
        {isDesktop && (
          <aside className="desk-detail">
            {detail ? (
              <DetailSheet key={detail.key} data={detail} editors={editors} onClose={closeDetail} inline onUploadReceipt={uploadReceiptFromDetail} />
            ) : (
              <div className="desk-empty">
                <span className="material-symbols-outlined">monitoring</span>
                <p>Select a transaction to deep-dive</p>
              </div>
            )}
          </aside>
        )}
      </div>

      {currentEnvironmentId && splitTx && (
        <TransactionModal isOpen onClose={() => setSplitTx(null)} title="Custom Split" mobileMode="sheet">
          <TransactionSplitForm
            environmentId={currentEnvironmentId}
            transaction={splitTx}
            mode="custom"
            onSaved={async () => {
              await reloadTransactions();
              setSplitTx(null);
              finish('Transaction split');
            }}
            onCancel={() => setSplitTx(null)}
          />
        </TransactionModal>
      )}

      <input
        ref={receiptPicker}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        data-testid="receipt-picker"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          setReceiptFile(file);
          setReceipt({ open: true, txId: receiptPickerTarget.current });
        }}
      />

      {currentEnvironmentId && (
        <TransactionModal isOpen={receiptOpen} onClose={closeReceipt} title="Scan Receipt" size="wide" mobileMode="sheet">
          <ReceiptScanForm
            environmentId={currentEnvironmentId}
            existingTransactionId={receipt.txId ?? undefined}
            initialDraft={scan.status === 'done' ? scan.draft : undefined}
            initialFileName={scan.fileName}
            initialFile={scan.status === 'done' ? undefined : receiptFile ?? undefined}
            autoProcess
            initialAccountId={(receipt.txId ? allTx.find((tx) => tx.id === receipt.txId)?.accountId : undefined) || scan.defaultAccountId}
            backgroundStatus={scan.status}
            backgroundError={scan.error}
            onProcessInBackground={handleProcessInBackground}
            onPersisted={() => reloadTransactions()}
            onSaved={async (transactionId) => {
              const attachedToTransaction = Boolean(receipt.txId);
              if (transactionId) {
                setFreshReceiptIds((prev) => [transactionId, ...prev.filter((id) => id !== transactionId)]);
              }
              resetScan();
              setReceipt({ open: false, txId: null });
              setReceiptFile(null);
              await reloadTransactions();
              listRef.current?.scrollTo({ top: 0 });
              finish(attachedToTransaction ? 'Receipt added' : 'Transaction added from receipt');
            }}
            onOpenTransaction={(id) => {
              closeReceipt();
              const tx = allTx.find((t) => t.id === id);
              if (tx) openTx(tx);
            }}
            onCancel={closeReceipt}
          />
        </TransactionModal>
      )}

      <TransactionModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="New Transaction" mobileMode="sheet">
        <TransactionForm onSave={handleSaveNew} onCancel={() => setIsAddOpen(false)} />
      </TransactionModal>
    </div>
  );
}

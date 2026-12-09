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
 * The global top bar's + opens the same New Transaction pop-up as /transactions.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTransactions } from '../contexts/TransactionsContext';
import { useTags } from '../contexts/TagsContext';
import { useRecurringEvents } from '../contexts/RecurringEventsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { useHeaderSetters } from '../contexts/HeaderActionsContext';
import {
  createTransaction,
  replaceTransactionTags,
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
import ActivityRow, { type SubItemOpen } from '../components/VixuzActivity/ActivityRow';
import DetailSheet, { type DetailData, type DetailEditors } from '../components/VixuzActivity/DetailSheet';
import { dateHeader, dateLong, money, txName } from '../components/VixuzActivity/format';
import '../components/VixuzActivity/activity.css';

const svg = (children: React.ReactNode, size?: number, width = 2) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" width={size} height={size}>{children}</svg>
);

/** Bulk actions the API can't do yet (or that need exactly one row) look disabled. */
const OFF: React.CSSProperties = { opacity: 0.4, cursor: 'default' };

function matches(tx: Transaction, q: string) {
  return [tx.merchant, tx.description, tx.account, tx.category].filter(Boolean).join(' ').toLowerCase().includes(q);
}

export default function TransactionsV2() {
  const { groups, loading, error, totals, reloadTransactions, updateTransaction, bulkUpdateTransactions, removeTransaction } = useTransactions();
  const { tags } = useTags();
  const { unmarkOccurrence } = useRecurringEvents();
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const { setOnAddTransaction } = useHeaderSetters();
  const currency = currentEnvironment?.baseCurrency || 'PLN';

  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<DetailData | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isAddOpen, setIsAddOpen] = useState(false);
  /** What the open sheet edits: a transaction, or a receipt line of a bundle. */
  const [target, setTarget] = useState<{ kind: 'tx'; id: string } | { kind: 'item'; id: string; parentId: string } | null>(null);
  /** Bulk actions: which picker is open, and a short status shown in the select bar. */
  const [bulkPicker, setBulkPicker] = useState<{ kind: 'category'; anchor: DOMRect } | { kind: 'tags' } | null>(null);
  const [splitTx, setSplitTx] = useState<Transaction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** Receipt-line edits, applied over the rows' cached items. */
  const [itemPatches, setItemPatches] = useState<Record<string, Partial<ApiTransactionItemResponse>>>({});
  const selectMode = selected.size > 0;

  // Global top bar (+) → New Transaction pop-up
  useEffect(() => {
    setOnAddTransaction(() => setIsAddOpen(true));
    return () => setOnAddTransaction(undefined);
  }, [setOnAddTransaction]);

  const handleSaveNew = useCallback(async (data: CreateTransactionPayload) => {
    if (!currentEnvironmentId) throw new Error('No active environment selected');
    await createTransaction(currentEnvironmentId, data);
    await reloadTransactions();
    setIsAddOpen(false);
  }, [currentEnvironmentId, reloadTransactions]);

  const allTx = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  const visibleGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groups
      .map((g) => ({
        label: dateHeader(g.items[0]?.transactionDate) || g.dateLabel,
        items: q ? g.items.filter((tx) => matches(tx, q)) : g.items,
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, search]);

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
      isCredit: tx.income,
      date: dateLong(tx.transactionDate),
      category: tx.category,
      categoryId: tx.categoryId,
      categoryEmoji: tx.categoryEmoji,
      account: tx.account,
      merchant: title,
      tagIds: tx.tagIds || [],
      name: tx.description || '',
      notes: tx.description || '',
      // The title is the merchant (no merchant endpoint yet); the description is edited as the note.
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
      merchant: parentName,
      tagIds: item.tagIds ?? [],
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

  async function bulkReviewed() {
    const ids = storedIds;
    if (ids.length === 0) return;
    bulkUpdateTransactions(ids, { isReviewed: true });
    finish(`Marked ${ids.length} as reviewed`);
  }

  async function bulkDelete() {
    const count = selectedTxs.length;
    if (count === 0) return;
    if (!window.confirm(`Delete ${count} transaction${count === 1 ? '' : 's'}? This cannot be undone.`)) return;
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
    setSplitTx(single);
  }

  function toggleSelect(id: string) {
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
              <button className="filter-btn">{svg(<><line x1="4" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="11" y1="18" x2="13" y2="18"/></>, 17)}</button>
            </div>
          </div>

          {/* ── LIST ── */}
          <div className={`tx-list${selectMode ? ' select-mode' : ''}`}>
            {loading && groups.length === 0 && <div className="date-header">Loading…</div>}
            {!loading && error && <div className="date-header">{error}</div>}
            {!loading && !error && visibleGroups.length === 0 && (
              <div className="date-header">{search ? 'No matching transactions' : 'No transactions yet'}</div>
            )}
            {visibleGroups.map((g) => (
              <div key={g.label}>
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
                    itemPatches={itemPatches}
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
                for one selected transaction. Set Recurring and Goal: no API yet, as in the mockup. */}
            <div className="action-grid">
              <div className="action-btn" style={OFF}>{svg(<><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/></>)} Set Recurring</div>
              <div className="action-btn" onClick={(e) => setBulkPicker({ kind: 'category', anchor: e.currentTarget.getBoundingClientRect() })}>{svg(<><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>)} Category</div>
              <div className="action-btn" style={single ? undefined : OFF} onClick={bulkSplit}>{svg(<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>)} Split</div>
              <div className="action-btn" style={single ? undefined : OFF} onClick={bulkEdit}>{svg(<><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></>)} Edit details</div>
              <div className="action-btn" onClick={() => setBulkPicker({ kind: 'tags' })}>{svg(<><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></>)} Tags</div>
              <div className="action-btn" style={OFF}>{svg(<><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></>)} Goal</div>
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
            <div className="sheet-backdrop open" onClick={(e) => { if (e.target === e.currentTarget) setBulkPicker(null); }}>
              <div className="sheet">
                <div className="sheet-handle" />
                <div className="sheet-header">
                  <div>
                    <div className="sheet-title">Tags</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{notice === 'Saving…' ? 'Saving…' : `${selectedTxs.length} selected`}</div>
                  </div>
                  <div className="sheet-actions">
                    <button className="sheet-action" onClick={() => setBulkPicker(null)}>{svg(<><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>, undefined, 2.5)}</button>
                  </div>
                </div>
                <div className="sheet-sep" />
                <div className="sheet-section">
                  <div className="tags-list">
                    {tags.length === 0 && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>No tags yet — create one from a transaction’s detail.</div>}
                    {tags.map((t) => {
                      const state = bulkTagState(t.id);
                      return (
                        <div key={t.id} className={`tag-chip${state === 'all' ? ' active selected-tag' : ''}`} style={state === 'some' ? { borderStyle: 'dashed', borderColor: 'var(--accent)' } : undefined} onClick={() => { void bulkToggleTag(t.id); }}>
                          <span className="tag-dot" style={{ background: t.hex || /#[0-9a-f]{3,8}/i.exec(t.dotColor || '')?.[0] || 'var(--accent)' }} /> {t.label}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="sheet-bottom-pad" />
              </div>
            </div>
          )}

          {bulkPicker?.kind === 'category' && (
            <CategoryPicker anchorRect={bulkPicker.anchor} onClose={() => setBulkPicker(null)} onSelect={(label, emoji, cls, categoryId) => { void bulkCategory(label, emoji, cls, categoryId); }} />
          )}

          <DetailSheet key={detail?.key ?? 'none'} data={detail} editors={editors} onClose={() => { setDetail(null); setTarget(null); }} />
        </div>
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

      <TransactionModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="New Transaction" mobileMode="sheet">
        <TransactionForm onSave={handleSaveNew} onCancel={() => setIsAddOpen(false)} />
      </TransactionModal>
    </div>
  );
}

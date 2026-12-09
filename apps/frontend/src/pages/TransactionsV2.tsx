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
import ActivityRow, { type SubItemOpen } from '../components/VixuzActivity/ActivityRow';
import DetailSheet, { type DetailData, type DetailEditors } from '../components/VixuzActivity/DetailSheet';
import { dateHeader, dateLong, money, txName } from '../components/VixuzActivity/format';
import '../components/VixuzActivity/activity.css';

const svg = (children: React.ReactNode, size?: number, width = 2) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" width={size} height={size}>{children}</svg>
);

function matches(tx: Transaction, q: string) {
  return [tx.merchant, tx.description, tx.account, tx.category].filter(Boolean).join(' ').toLowerCase().includes(q);
}

export default function TransactionsV2() {
  const { groups, loading, error, totals, reloadTransactions, updateTransaction } = useTransactions();
  const { currentEnvironmentId, currentEnvironment } = useEnvironment();
  const { setOnAddTransaction } = useHeaderSetters();
  const currency = currentEnvironment?.baseCurrency || 'PLN';

  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<DetailData | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isAddOpen, setIsAddOpen] = useState(false);
  /** What the open sheet edits: a transaction, or a receipt line of a bundle. */
  const [target, setTarget] = useState<{ kind: 'tx'; id: string } | { kind: 'item'; id: string; parentId: string } | null>(null);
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

          {/* ── SELECT PANEL (bulk actions not wired yet, as in the mockup) ── */}
          <div className={`select-panel${selectMode ? ' show' : ''}`}>
            <div className="select-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button className="select-close" onClick={() => setSelected(new Set())}>{svg(<><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>, 18, 2.5)}</button>
                <span className="select-count">{selected.size} selected</span>
              </div>
              <button
                onClick={() => setSelected(new Set(visibleGroups.flatMap((g) => g.items.map((tx) => tx.id))))}
                style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              >
                Select all
              </button>
            </div>
            <div className="action-grid">
              <div className="action-btn">{svg(<><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/></>)} Set Recurring</div>
              <div className="action-btn">{svg(<><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>)} Category</div>
              <div className="action-btn">{svg(<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>)} Split</div>
              <div className="action-btn">{svg(<><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></>)} Edit details</div>
              <div className="action-btn">{svg(<><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></>)} Tags</div>
              <div className="action-btn">{svg(<><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></>)} Goal</div>
              <div className="action-btn" style={{ gridColumn: '1/3' }}>{svg(<><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></>)} Mark Reviewed</div>
              <div className="action-btn danger">{svg(<><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/></>)} Delete</div>
            </div>
          </div>

          <DetailSheet key={detail?.key ?? 'none'} data={detail} editors={editors} onClose={() => { setDetail(null); setTarget(null); }} />
        </div>
      </div>

      <TransactionModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="New Transaction" mobileMode="sheet">
        <TransactionForm onSave={handleSaveNew} onCancel={() => setIsAddOpen(false)} />
      </TransactionModal>
    </div>
  );
}

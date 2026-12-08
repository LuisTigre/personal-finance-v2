/**
 * TransactionsV2 — Vixuz redesign migration page
 *
 * Route: /transactions-v2/:id?
 *
 * Lives alongside /transactions. CRUD wired to the same contexts and APIs.
 * Visual layer progressively replaced with Vixuz design system components.
 *
 * Migration status:
 *   [x] Route registered in App.tsx
 *   [x] TransactionFeed (desktop — unchanged)
 *   [x] VixuzTransactionList (mobile — Vixuz native list)
 *   [x] TransactionDetail (existing — keeping CRUD intact)
 *   [x] VixuzSheet wraps mobile detail
 *   [ ] Vixuz merchant editor sheet
 */

import { useState, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import TransactionFeed from '../components/Transactions/TransactionFeed';
import TransactionDetail from '../components/Transactions/TransactionDetail';
import type { TransactionRowItem } from '../components/Transactions/TransactionRow';
import PanelDivider from '../components/PanelDivider';
import { VixuzSheet, VixuzTransactionList } from '../components/Vixuz';
import { useTransactions } from '../contexts/TransactionsContext';
import type { Transaction } from '../data/transactions';
import { useEnvironment } from '../contexts/EnvironmentContext';
import {
  replaceTransactionTags,
  updateTransactionCategory,
} from '../api/transactionService';

export default function TransactionsV2() {
  const navigate = useNavigate();
  const { currentEnvironmentId } = useEnvironment();
  const { groups, loading, error, updateTransaction, bulkUpdateTransactions, toggleReview } =
    useTransactions();

  const { id } = useParams<{ id?: string }>();
  const [activeIdState, setActiveIdState] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // URL param takes priority over local state
  const activeId = useMemo(() => {
    if (id) return id.includes('::') ? id.split('::')[0] : id;
    return activeIdState;
  }, [id, activeIdState]);

  const setActiveId = useCallback(
    (newId: string | null) => {
      setActiveIdState(newId);
      if (newId) navigate(`/transactions-v2/${newId}`);
      else if (id) navigate('/transactions-v2');
    },
    [navigate, id],
  );

  // Resolve active transaction object
  const activeTransaction = useMemo<Transaction | null>(() => {
    if (!activeId) return null;
    for (const g of groups) {
      const found = g.items.find((t) => t.id === activeId);
      if (found) return found;
    }
    return null;
  }, [activeId, groups]);

  // ── Selection ──────────────────────────────────────────────────────────────
  const handleSelect = useCallback((id: string) => {
    setActiveId(id);
    setSelectedIds(new Set());
  }, [setActiveId]);

  const handleOpen = useCallback((id: string) => {
    setActiveId(id);
  }, [setActiveId]);

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(
    (toggle: boolean) => {
      if (toggle) {
        setSelectedIds(new Set(groups.flatMap((g) => g.items.map((t) => t.id))));
      } else {
        setSelectedIds(new Set());
      }
    },
    [groups],
  );

  // ── Category ───────────────────────────────────────────────────────────────
  const handleCategoryChange = useCallback(
    async (txId: string, category: string, categoryEmoji: string, categoryClass: string, categoryId?: string) => {
      const realId = txId.split('::')[0];
      updateTransaction(realId, { category, categoryEmoji, categoryClass, categoryId });
      if (!currentEnvironmentId || !categoryId) return;
      try {
        await updateTransactionCategory(currentEnvironmentId, realId, categoryId);
      } catch (e) {
        console.error('Category update failed', e);
      }
    },
    [currentEnvironmentId, updateTransaction],
  );

  const handleBulkCategoryChange = useCallback(
    async (category: string, emoji: string, cls: string, categoryId?: string) => {
      const realIds = Array.from(selectedIds).map((id) => id.split('::')[0]);
      bulkUpdateTransactions(realIds, { category, categoryEmoji: emoji, categoryClass: cls, categoryId });
      if (!currentEnvironmentId || !categoryId) return;
      await Promise.allSettled(
        realIds.map((rid) => updateTransactionCategory(currentEnvironmentId, rid, categoryId)),
      );
    },
    [currentEnvironmentId, selectedIds, bulkUpdateTransactions],
  );

  // ── Tags ───────────────────────────────────────────────────────────────────
  const handleTagsChange = useCallback(
    async (txId: string, tagIds: string[]) => {
      const realId = txId.split('::')[0];
      updateTransaction(realId, { tagIds });
      if (!currentEnvironmentId) return;
      try {
        await replaceTransactionTags(currentEnvironmentId, realId, tagIds);
      } catch (e) {
        console.error('Tag update failed', e);
      }
    },
    [currentEnvironmentId, updateTransaction],
  );

  // ── Identity (name / amount inline edit) ──────────────────────────────────
  const handleIdentityChange = useCallback(
    (id: string, patch: { description?: string; amountValue?: number }) => {
      const realId = id.split('::')[0];
      const update: Partial<Transaction> = {};
      if (patch.description !== undefined) update.description = patch.description;
      if (patch.amountValue !== undefined) update.amountValue = patch.amountValue;
      updateTransaction(realId, update);
    },
    [updateTransaction],
  );

  // ── Review ─────────────────────────────────────────────────────────────────
  const handleToggleReview = useCallback(() => {
    if (!activeId || !currentEnvironmentId) return;
    toggleReview(activeId.split('::')[0], currentEnvironmentId);
  }, [activeId, currentEnvironmentId, toggleReview]);

  // ── Item sub-row select ────────────────────────────────────────────────────
  const handleItemSelect = useCallback(
    (parentTx: Transaction, item: TransactionRowItem) => {
      setActiveId(`${parentTx.id}::${item.id}`);
    },
    [setActiveId],
  );

  // Shared detail panel props
  const detailProps = {
    transaction: activeTransaction,
    onTagsChange: (tagIds: string[]) => { if (activeId) handleTagsChange(activeId, tagIds); },
    onToggleReview: handleToggleReview,
    onIdentityChange: handleIdentityChange,
    onCategoryChange: handleCategoryChange,
    onClose: () => setActiveId(null),
  };

  return (
    <div className="flex h-full w-full overflow-hidden font-manrope bg-[#010810]">

      {/* ── Feed ────────────────────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 overflow-hidden flex flex-col">

        {/* Mobile: Vixuz native list */}
        <div className="md:hidden h-full overflow-y-auto overscroll-contain">
          <VixuzTransactionList
            groups={groups}
            loading={loading}
            error={error}
            activeId={activeId}
            onOpen={handleOpen}
            onSelect={handleToggleSelect}
          />
        </div>

        {/* Desktop: existing TransactionFeed — untouched */}
        <div className="hidden md:flex flex-col flex-1 min-h-0 overflow-hidden">
          <TransactionFeed
            groups={groups}
            loading={loading}
            error={error}
            activeId={activeId}
            selectedIds={selectedIds}
            onSelect={handleSelect}
            onOpen={handleOpen}
            onToggleSelect={handleToggleSelect}
            onSelectAll={handleSelectAll}
            onBulkCategoryChange={handleBulkCategoryChange}
            onBulkTagToggle={() => {}}
            onBulkClearTags={() => {}}
            onBulkGoalChange={() => {}}
            onBulkSetReviewed={() => {}}
            onBulkDelete={() => {}}
            onBulkRecurringToggle={() => {}}
            bulkRecurringMode="set"
            onCategoryChange={handleCategoryChange}
            onTagsChange={handleTagsChange}
            onItemSelect={handleItemSelect}
          />
        </div>

      </div>

      {/* ── Divider (desktop) ────────────────────────────────────────────────── */}
      <div className="hidden md:flex">
        <PanelDivider />
      </div>

      {/* ── Detail panel (desktop right) ─────────────────────────────────────── */}
      <div className="hidden md:flex w-[380px] lg:w-[420px] shrink-0 overflow-hidden">
        <TransactionDetail {...detailProps} />
      </div>

      {/* ── Detail bottom sheet (mobile) — VixuzSheet ────────────────────────── */}
      <div className="md:hidden">
        <VixuzSheet
          open={!!activeTransaction}
          onClose={() => setActiveId(null)}
          zIndex={150}
        >
          <TransactionDetail {...detailProps} />
        </VixuzSheet>
      </div>

    </div>
  );
}

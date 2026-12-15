/**
 * A category's details in a bottom sheet (phones): this month against the
 * budget, the 36-month history, key metrics, its subcategories and its
 * transactions. A subcategory opens in a second sheet on top, a transaction in
 * its detail sheet on top — each closes back to the sheet under it.
 */
import { useState } from 'react';
import { sheetZ } from '../Shared/sheetStack';
import type { Category } from './CategoriesList';
import CategorySheet from './CategorySheet';
import StackSheet, { SheetAction } from '../Shared/StackSheet';
import SheetTxList from '../Shared/SheetTxList';
import TxDetailSheet from '../VixuzActivity/TxDetailSheet';
import EditIcon from '../Shared/EditIcon';
import { useTransactions } from '../../contexts/TransactionsContext';
import { formatMoney } from '../../lib/currency';
import { colorTile } from '../../lib/categoryColors';
import { progressColor } from '../../lib/budgetStatus';

interface MonthlySpend {
  month: string;
  spent: number;
  label?: string;
  year?: number;
}

interface Props {
  category: Category;
  level?: number;
  currencyCode: string;
  /** 36-month history for a category (the page builds it from the categories it loaded). */
  monthlyFor: (category: Category) => MonthlySpend[];
  onSave: (updated: Category) => void;
  onDelete: (category: Category) => void;
  onClose: () => void;
  /** Colours other categories already have (colour → name). */
  takenColors?: Map<string, string>;
}

export default function CategoryDetailSheet({ category, level = 0, currencyCode, monthlyFor, onSave, onDelete, onClose, takenColors }: Props) {
  const { groups } = useTransactions();
  const [editing, setEditing] = useState(false);
  const [saveTrigger, setSaveTrigger] = useState(0);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [openSubId, setOpenSubId] = useState<string | null>(null);
  const [openTxId, setOpenTxId] = useState<string | null>(null);

  const subs = category.subcategories ?? [];
  // A parent category also shows the transactions of its subcategories.
  const ids = new Set([category.id, ...subs.map((s) => s.id)]);
  const transactions = groups.flatMap((g) => g.items).filter((tx) => tx.categoryId && ids.has(tx.categoryId));
  const openSub = subs.find((s) => s.id === openSubId);
  const isIncome = category.categoryType === 'INCOME';
  const fmt = (n: number) => formatMoney(n, currencyCode, { maximumFractionDigits: n % 1 === 0 ? 0 : 2 });

  return (
    <>
      <StackSheet
        level={level}
        leading={category.emoji || '🏷️'}
        title={category.label}
        subtitle={category.budget > 0 ? `${fmt(category.spent)} of ${fmt(category.budget)} this month` : `${fmt(category.spent)} this month`}
        onClose={onClose}
        actions={
          <>
            <SheetAction
              label={editing ? 'Save category' : 'Edit category'}
              active={editing}
              onClick={() => (editing ? setSaveTrigger((n) => n + 1) : setEditing(true))}
            >
              {editing ? <span className="material-symbols-outlined text-[16px] leading-none">check</span> : <EditIcon size={15} />}
            </SheetAction>
            {!editing && (
              <SheetAction label="Adjust budget" active={adjustOpen} onClick={() => setAdjustOpen((open) => !open)}>
                <span className="material-symbols-outlined text-[16px] leading-none">tune</span>
              </SheetAction>
            )}
            <SheetAction label="Delete category" danger onClick={() => onDelete(category)}>
              <span className="material-symbols-outlined text-[16px] leading-none">delete</span>
            </SheetAction>
          </>
        }
      >
        <CategorySheet
          embedded
          category={category}
          monthlySpend={monthlyFor(category)}
          totalSpent={category.spent}
          categories={[category]}
          overviewType={isIncome ? 'income' : 'expense'}
          overviewTarget={category.budget}
          isEditing={editing}
          saveTrigger={saveTrigger}
          currencyCode={currencyCode}
          adjustOpen={adjustOpen}
          onAdjustOpenChange={setAdjustOpen}
          overlayZ={sheetZ(level) + 5}
          takenColors={takenColors}
          onSave={(updated) => {
            onSave(updated);
            setEditing(false);
          }}
        />

        {subs.length > 0 && (
          <>
            <div className="mt-2 flex items-center justify-between px-4">
              <h3 className="text-[13px] font-semibold">Subcategories</h3>
              <span className="text-[11px] text-[#7d8590]">{subs.length}</span>
            </div>
            <div className="mt-1">
              {subs.map((sub) => {
                const pct = sub.budget > 0 ? Math.min(100, (sub.spent / sub.budget) * 100) : 0;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setOpenSubId(sub.id)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-white/[0.03] active:bg-white/[0.05]"
                  >
                    <span className="w-9 h-9 rounded-xl flex items-center justify-center text-[16px] shrink-0" style={colorTile(category.color, true)}>{sub.emoji || '🏷️'}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-[13px] font-semibold truncate">{sub.label}</span>
                        <span className="text-[12px] font-bold tabular-nums whitespace-nowrap">
                          {fmt(sub.spent)}
                          {sub.budget > 0 && <span className="text-[#7d8590] font-semibold"> / {fmt(sub.budget)}</span>}
                        </span>
                      </span>
                      <span className="mt-1.5 block h-1 rounded-full bg-[#1e293b] overflow-hidden">
                        <span className="block h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: progressColor(sub.spent, sub.budget, { recurring: sub.isRecurring, income: isIncome }) }} />
                      </span>
                    </span>
                    <span className="material-symbols-outlined text-[16px] text-[#484f58] shrink-0">chevron_right</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        <div className="mt-4 flex items-center justify-between px-4">
          <h3 className="text-[13px] font-semibold">Transactions</h3>
          <span className="text-[11px] text-[#7d8590]">{transactions.length}</span>
        </div>
        <SheetTxList
          transactions={transactions}
          currency={currencyCode}
          onOpen={setOpenTxId}
          empty={isIncome ? 'No income in this category yet.' : 'No spending in this category yet.'}
        />
      </StackSheet>

      {openSub && (
        <CategoryDetailSheet
          key={openSub.id}
          category={{ ...openSub, categoryType: category.categoryType } as Category}
          level={level + 1}
          currencyCode={currencyCode}
          monthlyFor={monthlyFor}
          onSave={onSave}
          onDelete={(c) => { setOpenSubId(null); onDelete(c); }}
          onClose={() => setOpenSubId(null)}
          takenColors={takenColors}
        />
      )}
      {openTxId && <TxDetailSheet txId={openTxId} level={level + 1} onClose={() => setOpenTxId(null)} />}
    </>
  );
}

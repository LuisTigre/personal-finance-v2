import { useEffect, useMemo, useState } from 'react';
import type { Transaction } from '../../data/transactions';
import {
  clearTransactionItems,
  getTransactionDetails,
  replaceTransactionItems,
} from '../../api/transactionService';
import categoryService from '../../api/categoryService';
import { flattenCategoryOptions, getCategoryDisplayLabel, type CategoryOption } from '../../lib/categoryOptions';
import { getNumericAmount } from '../../lib/transactions';
import { useCurrency } from '../../hooks/useCurrency';

interface SplitItem {
  id: string;
  name: string;
  categoryId: string;
  amount: string;
  note: string;
}

interface TransactionSplitFormProps {
  environmentId: string;
  transaction: Transaction;
  mode: 'even' | 'custom';
  onSaved: () => void | Promise<void>;
  onCancel: () => void;
}

export default function TransactionSplitForm({
  environmentId,
  transaction,
  mode,
  onSaved,
  onCancel,
}: TransactionSplitFormProps) {
  const { fmt } = useCurrency();
  const total = useMemo(() => getNumericAmount(transaction), [transaction]);

  const [items, setItems] = useState<SplitItem[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      setLoading(true);
      setError(null);

      try {
        const [details, categoryTree] = await Promise.all([
          getTransactionDetails(environmentId, transaction.id),
          categoryService.listCategories(environmentId),
        ]);

        if (!isMounted) {
          return;
        }

        const categoryOptions = flattenCategoryOptions(categoryTree);
        setCategories(categoryOptions);

        if (details.items && details.items.length > 0) {
          setItems(
            details.items.map((item, index) => ({
              id: item.id || `existing-${index}`,
              name: item.name || `Item ${index + 1}`,
              categoryId: item.categoryId || '',
              amount: Number(item.amount || 0).toFixed(2),
              note: item.note || '',
            })),
          );
          return;
        }

        if (mode === 'even') {
          const half = Number((total / 2).toFixed(2));
          const remainder = Number((total - half).toFixed(2));
          setItems([
            {
              id: crypto.randomUUID(),
              name: `${transaction.merchant} A`,
              categoryId: transaction.categoryId || '',
              amount: half.toFixed(2),
              note: '',
            },
            {
              id: crypto.randomUUID(),
              name: `${transaction.merchant} B`,
              categoryId: transaction.categoryId || '',
              amount: remainder.toFixed(2),
              note: '',
            },
          ]);
          return;
        }

        setItems([
          {
            id: crypto.randomUUID(),
            name: transaction.merchant,
            categoryId: transaction.categoryId || '',
            amount: total.toFixed(2),
            note: '',
          },
        ]);
      } catch (loadError) {
        console.error('Failed to load split transaction details:', loadError);
        if (isMounted) {
          setError('Unable to load split details for this transaction.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void loadData();

    return () => {
      isMounted = false;
    };
  }, [environmentId, transaction.id, transaction.merchant, transaction.categoryId, total, mode]);

  const allocated = useMemo(
    () => items.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0),
    [items],
  );
  const remaining = Number((total - allocated).toFixed(2));
  const isBalanced = Math.abs(remaining) < 0.01;

  const updateItem = (id: string, key: keyof SplitItem, value: string) => {
    setItems((previous) =>
      previous.map((item) => (item.id === id ? { ...item, [key]: value } : item)),
    );
  };

  const addItem = () => {
    setItems((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        name: '',
        categoryId: '',
        amount: '0.00',
        note: '',
      },
    ]);
  };

  const removeItem = (id: string) => {
    setItems((previous) => previous.filter((item) => item.id !== id));
  };

  const handleSave = async () => {
    if (!isBalanced) {
      setError('Split amount must equal the transaction total.');
      return;
    }

    const payloadItems = items.map((item, index) => ({
      name: item.name.trim() || `Item ${index + 1}`,
      categoryId: item.categoryId || undefined,
      amount: parseFloat(item.amount) || 0,
      note: item.note.trim() || undefined,
    }));

    if (payloadItems.some((item) => item.amount <= 0)) {
      setError('Every split item amount must be greater than zero.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await replaceTransactionItems(environmentId, transaction.id, { items: payloadItems });
      await onSaved();
    } catch (saveError) {
      console.error('Failed to save split transaction:', saveError);
      setError('Unable to save split transaction.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetToSingle = async () => {
    setSaving(true);
    setError(null);

    try {
      await clearTransactionItems(environmentId, transaction.id);
      await onSaved();
    } catch (resetError) {
      console.error('Failed to reset split transaction:', resetError);
      setError('Unable to reset this transaction to single mode.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-10 text-center text-[12px] font-bold text-[#486e9e]">
        Loading split details...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-white/[0.03] border border-white/10 px-4 py-3">
        <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-[1px] text-[#486e9e]">
          <span>Total</span>
          <span className="text-white">{transaction.amount}</span>
        </div>
        <div className="mt-2 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-[1px] text-[#486e9e]">
          <span>Allocated</span>
          <span className="text-white">{fmt(allocated)}</span>
        </div>
        <div className="mt-2 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-[1px] text-[#486e9e]">
          <span>Remaining</span>
          <span className={isBalanced ? 'text-[#22c55e]' : 'text-[#ef4444]'}>{fmt(remaining)}</span>
        </div>
      </div>

      <div className="space-y-3 max-h-[360px] overflow-y-auto no-scrollbar pr-1">
        {items.map((item, index) => (
          <div key={item.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-[1px] text-[#486e9e]">Item {index + 1}</span>
              {items.length > 1 && (
                <button
                  onClick={() => removeItem(item.id)}
                  className="text-[10px] font-extrabold uppercase tracking-[1px] text-[#ef4444] hover:text-white transition-colors"
                >
                  Remove
                </button>
              )}
            </div>

            <input
              value={item.name}
              onChange={(event) => updateItem(item.id, 'name', event.target.value)}
              placeholder="Item name"
              className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[12px] text-white placeholder:text-white/25 focus:outline-none focus:border-[#5b96f1]"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                value={item.amount}
                onChange={(event) => updateItem(item.id, 'amount', event.target.value)}
                type="number"
                step="0.01"
                min="0"
                className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[12px] text-white focus:outline-none focus:border-[#5b96f1]"
              />
              <select
                value={item.categoryId}
                onChange={(event) => updateItem(item.id, 'categoryId', event.target.value)}
                className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[12px] text-white focus:outline-none focus:border-[#5b96f1]"
              >
                <option value="">No category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.emoji} {getCategoryDisplayLabel(category)}
                  </option>
                ))}
              </select>
            </div>

            <input
              value={item.note}
              onChange={(event) => updateItem(item.id, 'note', event.target.value)}
              placeholder="Optional note"
              className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-[12px] text-white placeholder:text-white/25 focus:outline-none focus:border-[#5b96f1]"
            />
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-[#ef4444]/20 bg-[#ef4444]/10 px-4 py-2 text-[11px] font-semibold text-[#ffb4b4]">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between">
        <button
          onClick={addItem}
          className="text-[11px] font-extrabold uppercase tracking-[1px] text-[#5b96f1] hover:text-white transition-colors"
        >
          + Add line item
        </button>

        <button
          onClick={handleResetToSingle}
          disabled={saving}
          className="text-[11px] font-extrabold uppercase tracking-[1px] text-[#ef4444] hover:text-white transition-colors disabled:opacity-50"
        >
          Reset to single
        </button>
      </div>

      <div className="pt-2 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white font-extrabold tracking-tight transition-all"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || items.length === 0 || !isBalanced}
          className="flex-1 py-3 rounded-xl bg-[#5b96f1] hover:bg-[#6da2f3] text-white font-extrabold tracking-tight shadow-[0_10px_20px_rgba(91,150,241,0.2)] transition-all disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Split'}
        </button>
      </div>
    </div>
  );
}

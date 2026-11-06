import { getTransactionDetails, listTransactions, type ApiTransactionResponse, type ListTransactionsResponse } from '../api/transactionService';
import type { TransactionGroup } from '../data/transactions';
import { buildTransactionsView } from './transactions';

export function isGenericReceiptLabel(value: string | null | undefined): boolean {
  const text = (value || '').trim().toLowerCase();
  return text.startsWith('receipt from')
    || text === 'receipt scan'
    || text.startsWith('created from receipt');
}

function merchantIsReceiptStore(description: string, merchant: string): boolean {
  const tail = description.trim().replace(/^receipt from\s+/i, '').trim();
  return tail.length > 0 && tail.toLowerCase() === merchant.trim().toLowerCase();
}

/** Older receipts stored the product in merchant and "Receipt from …" in description. */
export function presentLineItem(description?: string | null, merchant?: string | null): { title: string; store: string } {
  const desc = (description || '').trim();
  const merchantValue = (merchant || '').trim();
  if (isGenericReceiptLabel(desc) && merchantValue && !isGenericReceiptLabel(merchantValue) && !merchantIsReceiptStore(desc, merchantValue)) {
    const store = desc.replace(/^receipt from\s+/i, '').trim();
    return { title: merchantValue, store: store || merchantValue };
  }
  return { title: desc || merchantValue, store: merchantValue };
}

export async function resolveReceiptLineName(
  environmentId: string,
  item: { id?: string; name?: string | null; merchant?: string | null },
): Promise<string> {
  let title = presentLineItem(item.name, item.merchant).title;
  if (isGenericReceiptLabel(title) && item.id) {
    try {
      const child = await getTransactionDetails(environmentId, item.id);
      const source = child.transaction;
      const resolved = presentLineItem(source?.description, source?.merchant).title;
      if (!isGenericReceiptLabel(resolved)) title = resolved;
    } catch (error) {
      console.error('Failed to read a receipt line name:', error);
    }
  }
  return title || item.name || 'Unnamed item';
}

function presentGroups(groups: TransactionGroup[]): TransactionGroup[] {
  return groups.map((group) => ({
    ...group,
    items: group.items.map((tx) => {
      const presented = presentLineItem(tx.description, tx.itemStoreName || tx.merchant);
      const isChild = Boolean(tx.parentId);
      return {
        ...tx,
        id: isChild && tx.parentId && !tx.id.startsWith(`${tx.parentId}::`)
          ? `${tx.parentId}::${tx.id}`
          : tx.id,
        description: presented.title,
        merchant: isChild ? presented.store : tx.merchant,
        itemStoreName: isChild ? presented.store : (tx.itemStoreName || tx.merchant),
        isItemized: false,
        itemCount: 0,
      };
    }),
  }));
}

async function expandParents(environmentId: string, response: ListTransactionsResponse): Promise<ApiTransactionResponse[]> {
  const parents = response.items.filter((item) => item.itemized || (item.itemCount ?? 0) > 0);
  const parentIds = new Set(parents.map((item) => item.id));
  const standalone = response.items.filter((item) => !parentIds.has(item.id));

  const expanded = await Promise.all(parents.map(async (parent) => {
    const details = await getTransactionDetails(environmentId, parent.id);
    const children = details.items || [];
    if (children.length === 0) {
      return [parent];
    }

    const named = await Promise.all(children.map(async (item) => {
      const title = await resolveReceiptLineName(environmentId, item);
      return {
        ...parent,
        id: item.id,
        parentId: parent.id,
        amount: Number(item.amount) || 0,
        description: title,
        merchant: parent.merchant,
        categoryId: item.categoryId ?? parent.categoryId,
        categoryName: item.categoryName ?? parent.categoryName,
        categoryEmoji: item.categoryEmoji ?? parent.categoryEmoji,
        tagIds: item.tagIds ? Array.from(item.tagIds) : parent.tagIds,
        itemized: false,
        itemCount: 0,
      } satisfies ApiTransactionResponse;
    }));

    return named;
  }));

  return [...standalone, ...expanded.flat()];
}

export async function loadItemViewGroups(environmentId: string, currency: string): Promise<TransactionGroup[]> {
  const response = await listTransactions(environmentId, { view: 'item' });
  const hasLineItems = response.items.some((item) => Boolean(item.parentId));
  const items = hasLineItems ? response.items : await expandParents(environmentId, response);
  const view = buildTransactionsView({ ...response, items }, currency);
  return presentGroups(view.groups);
}

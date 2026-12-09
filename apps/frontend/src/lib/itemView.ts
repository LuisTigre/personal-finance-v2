import { getTransactionDetails } from '../api/transactionService';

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

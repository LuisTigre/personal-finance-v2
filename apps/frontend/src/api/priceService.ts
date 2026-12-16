import api from './client';

/** A store's price for one product, per unit. */
export interface StorePrice {
  storeId: string;
  storeName: string;
  acronym?: string | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  /** What this workspace paid there last. */
  yourUnitPrice?: number | null;
  yourLastDate?: string | null;
  /** Typical price other workspaces paid there lately; only shown when enough of them bought it. */
  othersUnitPrice?: number | null;
  unitPrice: number;
}

/** A product the workspace bought, what it paid last, and where it is cheapest. */
export interface ProductPrice {
  itemId: string;
  productName: string;
  brand?: string | null;
  packageSize?: string | null;
  baseUnit?: 'KG' | 'L' | 'UNIT' | null;
  currency: string;
  purchases: number;
  lastUnitPrice: number;
  lastStoreId: string;
  lastStoreName?: string | null;
  lastDate?: string | null;
  cheapestStoreId?: string | null;
  cheapestStoreName?: string | null;
  cheapestUnitPrice?: number | null;
  /** Per unit, at the cheapest store; absent when the last store was the cheapest. */
  saving?: number | null;
  stores: StorePrice[];
}

/** A receipt line of a known product, and where it is cheaper. */
export interface LinePrice {
  lineId: string;
  itemId: string;
  productLabel: string;
  paidUnitPrice: number;
  cheapestStoreId?: string | null;
  cheapestStoreName?: string | null;
  cheapestUnitPrice?: number | null;
  saving?: number | null;
}

export async function getPrices(environmentId: string): Promise<ProductPrice[]> {
  const response = await api.get<ProductPrice[]>(`/api/v1/environments/${environmentId}/prices`);
  return response.data;
}

export async function getReceiptPrices(environmentId: string, transactionId: string): Promise<LinePrice[]> {
  const response = await api.get<LinePrice[]>(`/api/v1/environments/${environmentId}/prices/transactions/${transactionId}`);
  return response.data;
}

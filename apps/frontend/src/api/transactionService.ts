import api from './client';

export type ApiTransactionType = 'EXPENSE' | 'INCOME' | 'TRANSFER';

export interface ApiTransactionResponse {
  id: string;
  parentId?: string | null;
  type: ApiTransactionType;
  status: string;
  amount: number;
  currency: string;
  transactionDate: string;
  /** When the transaction was saved. Purchase date stays on transactionDate. */
  createdAt?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  categoryEmoji?: string | null;
  tagIds?: string[] | null;
  description?: string | null;
  merchant?: string | null;
  merchantAcronym?: string | null;
  merchantLogoUrl?: string | null;
  merchantPrimaryColor?: string | null;
  merchantSecondaryColor?: string | null;
  /** Merchant exactly as the bank or receipt gave it. Null on older transactions. */
  merchantRaw?: string | null;
  /** Store in the shared catalogue this transaction is linked to. */
  storeId?: string | null;
  /** True when an admin verified the store: badge, colours and logo are locked. */
  merchantVerified?: boolean;
  isReviewed: boolean;
  itemized: boolean;
  itemCount: number;
  accountId?: string | null;
  accountName?: string | null;
  accountProvider?: string | null;
  fromAccountId?: string | null;
  fromAccountName?: string | null;
  fromAccountProvider?: string | null;
  toAccountId?: string | null;
  toAccountName?: string | null;
  toAccountProvider?: string | null;
  /** The recurring item this transaction pays, if linked. */
  recurringItemId?: string | null;
  /** Search only (q of 2+ characters): ids of the receipt lines that matched the term. */
  matchedItemIds?: string[] | null;
  /** Search only: true when the transaction's own text matched the term. */
  matchedOnParent?: boolean | null;
}

export interface TransactionTotalsResponse {
  totalIncome: number;
  totalExpense: number;
  net: number;
}

export interface ListTransactionsResponse {
  items: ApiTransactionResponse[];
  totals: TransactionTotalsResponse;
}

export interface ListTransactionsParams {
  accountId?: string;
  from?: string;
  to?: string;
  type?: ApiTransactionType;
  q?: string;
  status?: string;
  view?: 'transaction' | 'item';
}

export interface CreateTransactionPayload {
  accountId?: string;
  fromAccountId?: string;
  toAccountId?: string;
  type: ApiTransactionType;
  amount: number;
  currency?: string;
  transactionDate: string;
  categoryId?: string;
  description?: string;
  merchant?: string;
}

export interface ApiTransactionItemResponse {
  id: string;
  name: string;
  merchant?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  categoryEmoji?: string | null;
  amount: number;
  quantity?: number | null;
  unitPrice?: number | null;
  note?: string | null;
  tagIds?: string[] | null;
}

export interface TransactionDetailsResponse {
  transaction: ApiTransactionResponse;
  items: ApiTransactionItemResponse[];
}

export interface ReplaceTransactionItemsPayload {
  items: Array<{
    name: string;
    categoryId?: string;
    amount: number;
    quantity?: number;
    unitPrice?: number;
    note?: string;
  }>;
}

export async function listTransactions(
  environmentId: string,
  params?: ListTransactionsParams,
): Promise<ListTransactionsResponse> {
  const query = new URLSearchParams();

  if (params?.accountId) query.set('accountId', params.accountId);
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  if (params?.type) query.set('type', params.type);
  if (params?.q) query.set('q', params.q);
  if (params?.status) query.set('status', params.status);
  if (params?.view) query.set('view', params.view);

  const suffix = query.toString() ? `?${query.toString()}` : '';
  const response = await api.get<ListTransactionsResponse>(
    `/api/v1/environments/${environmentId}/transactions${suffix}`
  );

  return response.data;
}

export async function createTransaction(
  environmentId: string,
  payload: CreateTransactionPayload,
): Promise<ApiTransactionResponse> {
  const response = await api.post<ApiTransactionResponse>(
    `/api/v1/environments/${environmentId}/transactions`,
    payload,
  );

  return response.data;
}

export async function getTransactionDetails(
  environmentId: string,
  transactionId: string,
): Promise<TransactionDetailsResponse> {
  const response = await api.get<TransactionDetailsResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}`,
  );

  return response.data;
}

export async function replaceTransactionItems(
  environmentId: string,
  transactionId: string,
  payload: ReplaceTransactionItemsPayload,
): Promise<ApiTransactionResponse> {
  const response = await api.put<ApiTransactionResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/items`,
    payload,
  );

  return response.data;
}

export async function clearTransactionItems(
  environmentId: string,
  transactionId: string,
): Promise<ApiTransactionResponse> {
  const response = await api.delete<ApiTransactionResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/items`,
  );

  return response.data;
}

export async function deleteTransaction(
  environmentId: string,
  transactionId: string,
): Promise<ApiTransactionResponse> {
  const response = await api.delete<ApiTransactionResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}`,
  );

  return response.data;
}

export async function replaceTransactionTags(
  environmentId: string,
  transactionId: string,
  tagIds: string[],
): Promise<ApiTransactionResponse> {
  const response = await api.put<ApiTransactionResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/tags`,
    { tagIds },
  );

  return response.data;
}

/** Moves an expense or income (and its receipt lines) to another existing account; the balances follow. */
export async function updateTransactionAccount(
  environmentId: string,
  transactionId: string,
  accountId: string,
): Promise<ApiTransactionResponse> {
  const response = await api.put<ApiTransactionResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/account`,
    { accountId },
  );

  return response.data;
}

/** Where a debt link points: an existing debt or person who owes you, or a new one to create. */
export type DebtChoice = { debtAccountId: string } | { newDebtName: string; debtTypeId?: string; owedToMe?: boolean };

/** Expense → pays the debt back; income → money borrowed (the debt grows). */
export async function linkTransactionToDebt(
  environmentId: string,
  transactionId: string,
  choice: DebtChoice,
): Promise<ApiTransactionResponse> {
  const response = await api.put<ApiTransactionResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/debt`,
    choice,
  );
  return response.data;
}

/** The transaction is an expense or income again; the debt goes back to what it was. */
export async function unlinkTransactionFromDebt(environmentId: string, transactionId: string): Promise<ApiTransactionResponse> {
  const response = await api.delete<ApiTransactionResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/debt`,
  );
  return response.data;
}

export async function updateTransactionCategory(
  environmentId: string,
  transactionId: string,
  categoryId: string | null,
): Promise<ApiTransactionResponse> {
  const response = await api.put<ApiTransactionResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/category`,
    { categoryId },
  );

  return response.data;
}

export async function updateTransactionDetails(
  environmentId: string,
  transactionId: string,
  payload: { description?: string; amount?: number; merchant?: string; acronym?: string; logoUrl?: string; primaryColor?: string; secondaryColor?: string },
): Promise<ApiTransactionResponse> {
  const response = await api.put<ApiTransactionResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/details`,
    payload,
  );
  return response.data;
}

export async function updateTransactionReviewStatus(
  environmentId: string,
  transactionId: string,
  isReviewed: boolean,
): Promise<ApiTransactionResponse> {
  const response = await api.put<ApiTransactionResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/review`,
    { isReviewed },
  );

  return response.data;
}

export async function getTransactionHistory(
  environmentId: string,
  categoryId?: string | null,
  merchant?: string | null,
): Promise<ListTransactionsResponse> {
  const query = new URLSearchParams();
  if (categoryId) query.set('categoryId', categoryId);
  if (merchant) query.set('merchant', merchant);

  const suffix = query.toString() ? `?${query.toString()}` : '';
  const response = await api.get<ListTransactionsResponse>(
    `/api/v1/environments/${environmentId}/transactions/history${suffix}`
  );

  return response.data;
}

export async function getSimilarByPurchasedItems(
  environmentId: string,
  transactionId: string,
): Promise<ListTransactionsResponse> {
  const response = await api.get<ListTransactionsResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/similar`
  );
  return response.data;
}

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
  categoryId?: string | null;
  categoryName?: string | null;
  categoryEmoji?: string | null;
  tagIds?: string[] | null;
  description?: string | null;
  merchant?: string | null;
  itemized: boolean;
  itemCount: number;
  accountId?: string | null;
  accountName?: string | null;
  fromAccountId?: string | null;
  fromAccountName?: string | null;
  toAccountId?: string | null;
  toAccountName?: string | null;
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
  categoryId?: string | null;
  categoryName?: string | null;
  amount: number;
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
    note?: string;
  }>;
}

export async function listTransactions(environmentId: string): Promise<ListTransactionsResponse> {
  const response = await api.get<ListTransactionsResponse>(
    `/api/v1/environments/${environmentId}/transactions`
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
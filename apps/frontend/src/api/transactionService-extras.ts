import api from './client';
import type { ApiTransactionResponse } from './transactionService';

export async function updateTransactionDescription(
  environmentId: string,
  transactionId: string,
  description: string
): Promise<ApiTransactionResponse> {
  const response = await api.put<ApiTransactionResponse>(
    `/api/v1/environments/${environmentId}/transactions/${transactionId}/description`,
    { description },
  );
  return response.data;
}

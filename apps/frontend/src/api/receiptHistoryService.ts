import api from './client';

export interface ReceiptHistoryItem {
  id: number;
  imageFilename: string;
  status: string;
  retailer?: string;
  receiptDate?: string;
  totalPaid?: number;
  createdAt?: string;
}

export async function listReceiptHistory(environmentId: string): Promise<ReceiptHistoryItem[]> {
  const response = await api.get<ReceiptHistoryItem[]>(
    `/api/v1/environments/${environmentId}/receipts/history`,
  );

  return response.data;
}

export function getReceiptHistoryFileUrl(environmentId: string, receiptId: number): string {
  return `${api.defaults.baseURL}/api/v1/environments/${environmentId}/receipts/history/${receiptId}/file`;
}

export async function fetchReceiptHistoryFileBlobUrl(
  environmentId: string,
  receiptId: number,
): Promise<string> {
  const response = await api.get<Blob>(
    `/api/v1/environments/${environmentId}/receipts/history/${receiptId}/file`,
    { responseType: 'blob' },
  );
  return URL.createObjectURL(response.data);
}

export async function retryReceiptHistory(
  environmentId: string,
  receiptId: number,
): Promise<void> {
  await api.post(`/api/v1/environments/${environmentId}/receipts/history/${receiptId}/retry`);
}

export async function deleteReceiptHistory(
  environmentId: string,
  receiptId: number,
): Promise<void> {
  await api.delete(`/api/v1/environments/${environmentId}/receipts/history/${receiptId}`);
}

export async function fetchReceiptHistoryFileBlob(
  environmentId: string,
  receiptId: number,
): Promise<Blob> {
  const response = await api.get<Blob>(
    `/api/v1/environments/${environmentId}/receipts/history/${receiptId}/file`,
    { responseType: 'blob' },
  );
  return response.data;
}

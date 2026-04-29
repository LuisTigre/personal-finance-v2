import api from './client';

export interface PendingReceipt {
  id: string;
  environmentId: string;
  receiptJobId?: string;
  retailer?: string;
  receiptDate?: string;
  totalPaid?: number;
  currency: string;
  imageFilename: string;
  ocrResult?: string;
  status: 'DRAFT' | 'APPROVED' | 'REJECTED';
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export async function listPendingReceipts(environmentId: string): Promise<PendingReceipt[]> {
  const response = await api.get(`/api/v1/environments/${environmentId}/receipts/pending`);
  return response.data;
}

export async function createPendingReceipt(
  environmentId: string,
  imageFilename: string,
  retailer?: string
): Promise<PendingReceipt> {
  const params = new URLSearchParams();
  params.append('imageFilename', imageFilename);
  if (retailer) params.append('retailer', retailer);

  const response = await api.post(`/api/v1/environments/${environmentId}/receipts/pending`, null, { params });
  return response.data;
}

export async function approvePendingReceipt(environmentId: string, draftId: string): Promise<void> {
  await api.post(`/api/v1/environments/${environmentId}/receipts/pending/${draftId}/approve`);
}

export async function rejectPendingReceipt(environmentId: string, draftId: string): Promise<void> {
  await api.delete(`/api/v1/environments/${environmentId}/receipts/pending/${draftId}`);
}

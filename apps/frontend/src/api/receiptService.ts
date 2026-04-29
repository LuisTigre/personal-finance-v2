import api from './client';

export interface ReceiptDraftItemResponse {
  name: string;
  amount: number;
  category?: string;
  subcategory?: string;
  quantity?: number;
  unitPrice?: number;
  categoryConfidence?: number;
  categoryReason?: string;
  categoryAlt?: string;
  subcategoryAlt?: string;
  categoryEmoji?: string;
  categoryColor?: string;
  categoryAltEmoji?: string;
  categoryAltColor?: string;
  subcategoryEmoji?: string;
  subcategoryAltEmoji?: string;
}

export interface ReceiptAiDraftResponse {
  merchant?: string;
  merchantType?: string;  // supermarket, pharmacy, fuel_station, restaurant, etc.
  receiptDate?: string;
  totalAmount?: number;
  currency?: string;
  items: ReceiptDraftItemResponse[];
  warnings?: string[];
  fileType?: string;
  pdfPageCount?: number;
  status?: string;
  needsReview?: boolean;
  computedTotal?: number;
  detectedTotal?: number;
  diffTotal?: number;
}

export interface ConfirmReceiptItemPayload {
  name: string;
  categoryId: string;
  amount: number;
}

export interface ConfirmReceiptPayload {
  accountId: string;
  transactionDate: string;
  merchant?: string;
  description?: string;
  totalAmount: number;
  currency?: string;
  items: ConfirmReceiptItemPayload[];
}

export interface ConfirmReceiptResponse {
  transactionId: string;
}

export interface ReceiptDuplicateCheckPayload {
  merchant: string;
  receiptDate: string;
  totalAmount?: number;
}

export interface ReceiptDuplicateCandidate {
  transactionId: string;
  merchant?: string;
  transactionDate: string;
  amount: number;
  currency: string;
  description?: string;
}

export interface ReceiptDuplicateCheckResponse {
  duplicateFound: boolean;
  message: string;
  candidates: ReceiptDuplicateCandidate[];
}

export async function scanReceipt(
  environmentId: string,
  file: File,
): Promise<ReceiptAiDraftResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post<ReceiptAiDraftResponse>(
    `/api/v1/environments/${environmentId}/receipts/scan`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    },
  );

  return response.data;
}

export async function confirmReceipt(
  environmentId: string,
  payload: ConfirmReceiptPayload,
): Promise<ConfirmReceiptResponse> {
  const response = await api.post<ConfirmReceiptResponse>(
    `/api/v1/environments/${environmentId}/receipts/confirm`,
    payload,
  );

  return response.data;
}

export async function checkReceiptDuplicate(
  environmentId: string,
  payload: ReceiptDuplicateCheckPayload,
): Promise<ReceiptDuplicateCheckResponse> {
  const response = await api.post<ReceiptDuplicateCheckResponse>(
    `/api/v1/environments/${environmentId}/receipts/duplicate-check`,
    payload,
  );

  return response.data;
}

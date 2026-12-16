import api from './client';

/** Platform admins only: locks (true) or unlocks (false) a store's badge, colours and logo for users. */
export async function verifyStore(storeId: string, verified: boolean): Promise<{ id: string; verified: boolean }> {
  const response = await api.put(`/api/v1/admin/stores/${storeId}/verification`, { verified });
  return response.data;
}

/** Platform admins only: locks (true) or unlocks (false) a bank's badge and logo for users. */
export async function verifyBank(bankId: string, verified: boolean): Promise<{ id: string; verified: boolean }> {
  const response = await api.put(`/api/v1/admin/banks/${bankId}/verification`, { verified });
  return response.data;
}

export type CatalogTargetType = 'STORE' | 'BANK';
export type CatalogReportReason = 'WRONG_LOGO' | 'WRONG_NAME' | 'WRONG_MERCHANT';
export type CatalogTaskType = 'REPORTED' | 'MISSING_LOGO' | 'REVIEW_LOGO';

export interface CatalogReport {
  id: string;
  targetType: CatalogTargetType;
  targetId: string;
  reason: CatalogReportReason;
  comment?: string | null;
  suggestedLogoUrl?: string | null;
  merchantRaw?: string | null;
  status: 'OPEN' | 'RESOLVED' | 'REJECTED';
  createdAt: string;
}

export interface CatalogTask {
  type: CatalogTaskType;
  targetType: CatalogTargetType;
  targetId: string;
  name: string;
  acronym?: string | null;
  country?: string | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  verified: boolean;
  /** Payments linked to the store. Null for banks. */
  usage?: number | null;
  updatedAt?: string | null;
  reports: CatalogReport[];
}

export interface CatalogTasks {
  tasks: CatalogTask[];
  counts: Record<CatalogTaskType, number>;
}

/** Any user: says a bank or store looks wrong. Reporting the same one again updates the report. */
export async function reportCatalogProblem(report: {
  targetType: CatalogTargetType;
  targetId: string;
  reason: CatalogReportReason;
  comment?: string;
  suggestedLogoUrl?: string;
  merchantRaw?: string;
}): Promise<CatalogReport> {
  const response = await api.post<CatalogReport>('/api/v1/catalog/reports', report);
  return response.data;
}

/** Admins only: reported entries, missing logos, and unverified logos to review. */
export async function getCatalogTasks(): Promise<CatalogTasks> {
  const response = await api.get<CatalogTasks>('/api/v1/admin/catalog-tasks');
  return response.data;
}

/** Admins only: closes the report and every other open report on the same entry. */
export async function closeCatalogReport(reportId: string, status: 'RESOLVED' | 'REJECTED'): Promise<CatalogReport[]> {
  const response = await api.put<CatalogReport[]>(`/api/v1/admin/reports/${reportId}`, { status });
  return response.data;
}

/** Admins only: fixes a store for every user. Undefined fields stay as they are. */
export async function updateCatalogStore(storeId: string, patch: {
  fullName?: string;
  acronym?: string;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  country?: string;
}): Promise<{ id: string; fullName: string; logoUrl?: string | null; verified: boolean }> {
  const response = await api.patch(`/api/v1/admin/stores/${storeId}`, patch);
  return response.data;
}

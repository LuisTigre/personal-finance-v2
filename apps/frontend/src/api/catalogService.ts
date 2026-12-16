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

export interface CatalogStore {
  id: string;
  externalId?: string;
  fullName: string;
  acronym?: string | null;
  country?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  logoUrl?: string | null;
  verified: boolean;
}

export interface MerchantPattern {
  id: string;
  storeId: string;
  pattern: string;
  /** Two-letter country, or null for every country. */
  country?: string | null;
  priority: number;
  createdAt: string;
}

export interface StoreAdmin {
  store: CatalogStore;
  payments: number;
  /** Bank spellings that already point at this store. */
  aliases: string[];
  patterns: MerchantPattern[];
}

export interface MerchantPreview {
  text: string;
  cleaned: string;
  store?: CatalogStore | null;
  newStoreName?: string | null;
}

/** Admins only: stores by name, bank spelling or rule, most used first (at most 50). */
export async function searchCatalogStores(q: string, country?: string): Promise<StoreAdmin[]> {
  const params: Record<string, string> = {};
  if (q.trim()) params.q = q.trim();
  if (country) params.country = country;
  const response = await api.get<StoreAdmin[]>('/api/v1/admin/stores', { params });
  return response.data;
}

/** Admins only: merchant text with these words goes to this store. Country empty = every country. */
export async function addMerchantPattern(storeId: string, pattern: string, country?: string): Promise<MerchantPattern> {
  const response = await api.post<MerchantPattern>(`/api/v1/admin/stores/${storeId}/patterns`, {
    pattern,
    country: country?.trim() || undefined,
  });
  return response.data;
}

export async function deleteMerchantPattern(patternId: string): Promise<void> {
  await api.delete(`/api/v1/admin/merchant-patterns/${patternId}`);
}

/** Admins only: which store a bank text would land on. Changes nothing. */
export async function testMerchantText(text: string, country?: string): Promise<MerchantPreview> {
  const response = await api.get<MerchantPreview>('/api/v1/admin/merchant-patterns/test', {
    params: { text, ...(country?.trim() ? { country: country.trim() } : {}) },
  });
  return response.data;
}

/** Admins only: moves everything from one store to another and removes the first. */
export async function mergeCatalogStore(storeId: string, intoStoreId: string): Promise<StoreAdmin> {
  const response = await api.post<StoreAdmin>(`/api/v1/admin/stores/${storeId}/merge`, { intoStoreId });
  return response.data;
}

export interface StoreCountry {
  /** Null: stores with no country. */
  country: string | null;
  stores: number;
}

/** Admins only: each country and how many stores it has. */
export async function getStoreCountries(): Promise<StoreCountry[]> {
  const response = await api.get<StoreCountry[]>('/api/v1/admin/store-countries');
  return response.data;
}

/** Admins only: adds a store before any payment uses it. It starts verified. */
export async function createCatalogStore(store: {
  fullName: string;
  acronym?: string;
  country?: string;
  logoUrl?: string;
  primaryColor?: string;
  patterns?: string[];
}): Promise<StoreAdmin> {
  const response = await api.post<StoreAdmin>('/api/v1/admin/stores', store);
  return response.data;
}

export interface CountryOverview {
  country: string | null;
  /** English name; missing on older servers. */
  name?: string | null;
  stores: number;
  storesWithLogo: number;
  storesVerified: number;
  rules: number;
  payments: number;
  banks: number;
  banksWithLogo: number;
  banksVerified: number;
  accounts: number;
}

export interface CatalogOverview {
  totals: CountryOverview;
  countries: CountryOverview[];
  todo: Record<CatalogTaskType, number>;
  /** Receipt texts seen on receipts that point at no product yet. */
  receiptTextsToLink?: number;
}

/** Admins only: the catalogue per country and the waiting work. Counts only. */
export async function getCatalogOverview(): Promise<CatalogOverview> {
  const response = await api.get<CatalogOverview>('/api/v1/admin/catalog-overview');
  return response.data;
}

export interface AdminBank {
  bank: {
    id: string;
    externalId: string;
    fullName: string;
    acronym?: string | null;
    swiftBic?: string | null;
    country: string;
    defaultCurrency?: string | null;
    primaryColor?: string | null;
    secondaryColor?: string | null;
    logoUrl?: string | null;
    verified: boolean;
  };
  /** Open accounts that use this bank. */
  accounts: number;
}

export interface AdminBankInput {
  fullName?: string;
  acronym?: string;
  country?: string;
  defaultCurrency?: string;
  swiftBic?: string;
  logoUrl?: string;
  primaryColor?: string;
}

/** Admins only: every bank with how many accounts use it. */
export async function listAdminBanks(): Promise<AdminBank[]> {
  const response = await api.get<AdminBank[]>('/api/v1/admin/banks');
  return response.data;
}

/** Admins only: adds a bank. It starts verified. */
export async function createAdminBank(bank: AdminBankInput): Promise<AdminBank> {
  const response = await api.post<AdminBank>('/api/v1/admin/banks', bank);
  return response.data;
}

/** Admins only: fixes a bank for every user. Undefined fields stay; blank clears. */
export async function updateAdminBank(bankId: string, patch: AdminBankInput): Promise<AdminBank> {
  const response = await api.patch<AdminBank>(`/api/v1/admin/banks/${bankId}`, patch);
  return response.data;
}

export interface AdminCountry {
  code: string;
  name: string;
  currency?: string | null;
  /** False: stores or banks use this code but no admin added the country yet. */
  saved: boolean;
  stores: number;
  banks: number;
}

export async function listAdminCountries(): Promise<AdminCountry[]> {
  const response = await api.get<AdminCountry[]>('/api/v1/admin/countries');
  return response.data;
}

/** Admins only: name and currency are filled in from the code when left empty. */
export async function addAdminCountry(country: { code: string; name?: string; currency?: string }): Promise<AdminCountry> {
  const response = await api.post<AdminCountry>('/api/v1/admin/countries', country);
  return response.data;
}

export async function updateAdminCountry(code: string, patch: { name?: string; currency?: string }): Promise<AdminCountry> {
  const response = await api.patch<AdminCountry>(`/api/v1/admin/countries/${code}`, patch);
  return response.data;
}

export type BaseUnit = 'KG' | 'L' | 'UNIT';

export interface ReceiptText {
  id: string;
  storeId: string;
  storeName: string;
  text: string;
  /** How many receipt lines printed it. */
  seen?: number;
}

export interface ProductItem {
  id: string;
  brand: string;
  packageSize?: string | null;
  acronym?: string | null;
  barcode?: string | null;
  purchases: number;
  receiptTexts: ReceiptText[];
}

export interface AdminProduct {
  id: string;
  externalId: string;
  fullName: string;
  acronym?: string | null;
  country?: string | null;
  baseUnit: BaseUnit;
  essential: boolean;
  logoUrl?: string | null;
  primaryColor?: string | null;
  items: ProductItem[];
}

export async function listAdminProducts(q: string, country?: string): Promise<AdminProduct[]> {
  const params: Record<string, string> = {};
  if (q.trim()) params.q = q.trim();
  if (country) params.country = country;
  const response = await api.get<AdminProduct[]>('/api/v1/admin/products', { params });
  return response.data;
}

export async function createAdminProduct(product: { fullName: string; country?: string; baseUnit: BaseUnit; essential?: boolean }): Promise<AdminProduct> {
  const response = await api.post<AdminProduct>('/api/v1/admin/products', product);
  return response.data;
}

export async function updateAdminProduct(productId: string, patch: { fullName?: string; country?: string; baseUnit?: BaseUnit; essential?: boolean }): Promise<AdminProduct> {
  const response = await api.patch<AdminProduct>(`/api/v1/admin/products/${productId}`, patch);
  return response.data;
}

export async function addProductItem(productId: string, item: { brand: string; packageSize?: string; barcode?: string }): Promise<AdminProduct> {
  const response = await api.post<AdminProduct>(`/api/v1/admin/products/${productId}/items`, item);
  return response.data;
}

export async function updateProductItem(itemId: string, patch: { brand?: string; packageSize?: string; barcode?: string }): Promise<AdminProduct> {
  const response = await api.patch<AdminProduct>(`/api/v1/admin/product-items/${itemId}`, patch);
  return response.data;
}

export async function addReceiptText(itemId: string, storeId: string, text: string): Promise<AdminProduct> {
  const response = await api.post<AdminProduct>(`/api/v1/admin/product-items/${itemId}/receipt-texts`, { storeId, text });
  return response.data;
}

export async function deleteReceiptText(textId: string): Promise<void> {
  await api.delete(`/api/v1/admin/receipt-texts/${textId}`);
}

/** A store's receipt text no admin linked to a product yet. Text and counts only. */
export interface UnlinkedReceiptText {
  id: string;
  storeId: string;
  storeName: string;
  storeCountry?: string | null;
  text: string;
  seen: number;
  lastSeenAt?: string | null;
}

export async function listUnlinkedReceiptTexts(query = ''): Promise<UnlinkedReceiptText[]> {
  const response = await api.get<UnlinkedReceiptText[]>('/api/v1/admin/receipt-texts/unlinked', { params: query.trim() ? { q: query.trim() } : {} });
  return response.data;
}

/** Points a receipt text at a product item; earlier purchases with it are linked too. */
export async function linkReceiptText(textId: string, itemId: string): Promise<{ product: AdminProduct; purchasesLinked: number }> {
  const response = await api.post<{ product: AdminProduct; purchasesLinked: number }>(`/api/v1/admin/receipt-texts/${textId}/link`, { itemId });
  return response.data;
}

/** Takes a receipt text that is not a product (a bag, a deposit) off the list. */
export async function setAsideReceiptText(textId: string): Promise<void> {
  await api.post(`/api/v1/admin/receipt-texts/${textId}/set-aside`);
}

/** Admins only: a value changed without a deploy, kept within its range. */
export interface PlatformSetting {
  key: string;
  label: string;
  description: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  /** Null while the default is in use. */
  updatedAt: string | null;
}

export async function listPlatformSettings(): Promise<PlatformSetting[]> {
  const response = await api.get<PlatformSetting[]>('/api/v1/admin/settings');
  return response.data;
}

export async function updatePlatformSetting(key: string, value: number): Promise<PlatformSetting> {
  const response = await api.patch<PlatformSetting>(`/api/v1/admin/settings/${encodeURIComponent(key)}`, { value });
  return response.data;
}

/** Admins only: counts from linking old payments to stores. */
export interface PaymentStoreBackfill {
  checked: number;
  linked: number;
  renamed: number;
  stores: number;
}

export async function linkOldPaymentsToStores(): Promise<PaymentStoreBackfill> {
  const response = await api.post<PaymentStoreBackfill>('/api/v1/admin/stores/link-old-payments');
  return response.data;
}

export type StoreImportStatus = 'READY' | 'CREATED' | 'EXISTS' | 'DUPLICATE' | 'INVALID';

export interface StoreImportRow {
  line: number;
  name: string;
  country?: string;
  rules: string[];
  status: StoreImportStatus;
  message?: string;
  storeId?: string;
}

export interface StoreImportResult {
  dryRun: boolean;
  ready: number;
  skipped: number;
  invalid: number;
  rows: StoreImportRow[];
}

/** Checks (dryRun) or adds a pasted list of stores, one per line. */
export async function importCatalogStores(text: string, dryRun: boolean): Promise<StoreImportResult> {
  const response = await api.post<StoreImportResult>('/api/v1/admin/stores/import', { text, dryRun });
  return response.data;
}

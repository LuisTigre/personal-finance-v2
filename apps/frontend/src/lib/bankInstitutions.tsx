import { useEffect, useState } from 'react';
import WebLogo from '../components/WebLogo';
import api from '../api/client';

export interface BankInstitution {
  id: string;
  bankId: string;
  displayName: string;
  badge: string;
  color: string;
  brandColor: string;
  brandRgb: { r: number; g: number; b: number };
  logoFile?: string;
  bg: string;
  /** Verified by an admin: only an admin changes its badge and logo. */
  verified?: boolean;
}

interface BankResponse {
  id: string;
  externalId: string;
  fullName: string;
  acronym?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  logoUrl?: string | null;
  verified?: boolean;
}

let catalog: BankInstitution[] = [];
let loading: Promise<BankInstitution[]> | null = null;

function hexToRgb(hex?: string | null): { r: number; g: number; b: number } {
  const raw = (hex || '').trim();
  const match = /^#?([0-9a-fA-F]{6})$/.exec(raw);
  if (!match) return { r: 91, g: 150, b: 241 };
  const value = match[1];
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

export function toInstitution(bank: BankResponse): BankInstitution {
  const color = bank.primaryColor || '#5b96f1';
  return {
    id: bank.externalId,
    bankId: bank.id,
    displayName: bank.fullName,
    badge: bank.acronym?.trim().slice(0, 5) || '',
    color,
    brandColor: color,
    brandRgb: hexToRgb(color),
    logoFile: bank.logoUrl || undefined,
    bg: bank.secondaryColor || '#ffffff',
    verified: Boolean(bank.verified),
  };
}

export function reloadBankCatalog(): Promise<BankInstitution[]> {
  loading = null;
  catalog = [];
  return ensureBankCatalog().then((list) => {
    window.dispatchEvent(new Event('banks:updated'));
    return list;
  });
}

/** After an admin verifies or unverifies a bank, so every screen sees the lock. */
// eslint-disable-next-line react-refresh/only-export-components
export function markBankVerified(bankId: string, verified: boolean) {
  const bank = catalog.find((b) => b.bankId === bankId);
  if (bank) upsertCatalog({ ...bank, verified });
}

function upsertCatalog(updated: BankInstitution) {
  const i = catalog.findIndex((bank) => bank.bankId === updated.bankId || bank.id === updated.id);
  catalog = i >= 0
    ? catalog.map((bank, idx) => (idx === i ? updated : bank))
    : [...catalog, updated];
  window.dispatchEvent(new Event('banks:updated'));
}

export async function updateBankLogo(bankId: string, logoUrl: string): Promise<BankResponse> {
  const response = await api.patch<BankResponse>(`/api/v1/banks/${bankId}`, { logoUrl });
  upsertCatalog(toInstitution(response.data));
  void reloadBankCatalog();
  return response.data;
}

export async function updateBankAcronym(bankId: string, acronym: string): Promise<BankResponse> {
  const response = await api.patch<BankResponse>(`/api/v1/banks/${bankId}`, { acronym });
  upsertCatalog(toInstitution(response.data));
  void reloadBankCatalog();
  return response.data;
}

export function ensureBankCatalog(): Promise<BankInstitution[]> {
  if (!loading) {
    loading = api.get<BankResponse[]>('/api/v1/banks')
      .then((response) => {
        catalog = response.data.map(toInstitution);
        return catalog;
      })
      .catch((error) => {
        loading = null;
        throw error;
      });
  }
  return loading;
}

export function useBankCatalog(): BankInstitution[] {
  const [banks, setBanks] = useState<BankInstitution[]>(catalog);
  useEffect(() => {
    let live = true;
    const load = () => {
      ensureBankCatalog()
        .then((list) => { if (live) setBanks(list); })
        .catch(() => { if (live) setBanks([]); });
    };
    load();
    const onUpdated = () => { if (live) setBanks([...catalog]); };
    window.addEventListener('banks:updated', onUpdated);
    return () => {
      live = false;
      window.removeEventListener('banks:updated', onUpdated);
    };
  }, []);
  return banks;
}

export function displayAcronym(name: string, acronym?: string | null): string {
  const short = acronym?.trim().slice(0, 5);
  if (short) return short;
  const letter = name.trim().charAt(0);
  return letter ? letter.toUpperCase() : '';
}

function fold(value?: string | null): string {
  return (value || '').trim().toLowerCase();
}

export function findInstitution(
  banks: BankInstitution[],
  provider?: string | null,
  bankId?: string | null,
): BankInstitution | undefined {
  if (bankId) {
    const byId = banks.find((bank) => bank.bankId === bankId);
    if (byId) return byId;
  }
  const raw = fold(provider);
  if (!raw) return undefined;
  const exact = banks.find((bank) => bank.id === raw || fold(bank.displayName) === raw || (fold(bank.badge) !== '' && fold(bank.badge) === raw));
  if (exact) return exact;
  return banks.find((bank) => raw.includes(bank.id) || fold(bank.displayName).includes(raw) || raw.includes(fold(bank.displayName)));
}

export function getInstitutionByProvider(provider?: string | null, bankId?: string | null): BankInstitution | undefined {
  return findInstitution(catalog, provider, bankId);
}

function Mark({ institution, compact }: { institution: BankInstitution; compact: boolean }) {
  const letters = displayAcronym(institution.displayName, institution.badge);
  const letterStyle = {
    color: institution.brandColor,
  };
  return (
    <span
      className={compact
        ? 'inline-flex h-4 min-w-4 items-center justify-center overflow-hidden text-[8px] font-extrabold leading-none tracking-tight'
        : 'inline-flex h-8 min-w-8 items-center justify-center overflow-hidden text-sm font-bold tracking-wide'}
      style={letterStyle}
    >
      <WebLogo
        key={institution.logoFile || institution.bankId}
        src={institution.logoFile}
        fallback={letters}
        style={compact ? { height: 16, width: 'auto' } : { height: 32, width: 'auto' }}
      />
    </span>
  );
}

export function BankMark({
  institutionId,
  institution,
  compact = false,
}: {
  institutionId?: string;
  institution?: BankInstitution;
  compact?: boolean;
}) {
  const banks = useBankCatalog();
  const resolved = institution
    || banks.find((bank) => bank.id === institutionId || bank.bankId === institutionId);
  if (!resolved) return null;
  return <Mark institution={resolved} compact={compact} />;
}

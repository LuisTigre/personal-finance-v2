import React from 'react';

// ─── Registry type ────────────────────────────────────────────────────────────
export interface BankInstitution {
  id: string;
  displayName: string;
  badge: string;
  color: string; // alias → brandColor, kept for Accounts.tsx compat
  brandColor: string;
  brandRgb: { r: number; g: number; b: number };
  logoFile?: string; // public path, e.g. /bank-logos/millennium.svg
  bg: string;
}

// ─── Master catalog ───────────────────────────────────────────────────────────
export const INSTITUTIONS: BankInstitution[] = [
  { id: 'pko-bp',      displayName: 'PKO Bank Polski', badge: 'PKO',        color: '#0b4ea2', brandColor: '#0b4ea2', brandRgb: { r: 11,  g: 78,  b: 162 }, logoFile: '/bank-logos/pko-bp.svg',        bg: '#dbeafe' },
  { id: 'pekao',       displayName: 'Bank Pekao',      badge: 'Pekao',      color: '#e11d2f', brandColor: '#e11d2f', brandRgb: { r: 225, g: 29,  b: 47  }, logoFile: '/bank-logos/pekao.svg',       bg: '#fee2e2' },
  { id: 'mbank',       displayName: 'mBank',           badge: 'mBank',      color: '#e2001a', brandColor: '#e2001a', brandRgb: { r: 226, g: 0,   b: 26  }, logoFile: '/bank-logos/mbank.svg',      bg: '#fff1f2' },
  { id: 'ing',         displayName: 'ING Bank Śląski', badge: 'ING',        color: '#ff6200', brandColor: '#ff6200', brandRgb: { r: 255, g: 98,  b: 0   }, logoFile: '/bank-logos/ing.svg',         bg: '#fff7ed' },
  { id: 'santander',   displayName: 'Santander',       badge: 'Santander',  color: '#ec0000', brandColor: '#ec0000', brandRgb: { r: 236, g: 0,   b: 0   }, logoFile: '/bank-logos/santander.svg',   bg: '#fef2f2' },
  { id: 'millennium',  displayName: 'Bank Millennium',  badge: 'BM',         color: '#c8102e', brandColor: '#c8102e', brandRgb: { r: 200, g: 16,  b: 46  }, logoFile: '/bank-logos/millennium.svg',  bg: '#fce7f3' },
  { id: 'alior',       displayName: 'Alior Bank',      badge: 'Alior',      color: '#C41230', brandColor: '#C41230', brandRgb: { r: 196, g: 18,  b: 48  }, logoFile: '/bank-logos/alior.svg',       bg: '#fff1f2' },
  { id: 'bnp',         displayName: 'BNP Paribas',     badge: 'BNP',        color: '#007744', brandColor: '#007744', brandRgb: { r: 0,   g: 119, b: 68  }, logoFile: '/bank-logos/bnp.svg',         bg: '#d1fae5' },
  { id: 'credit-agri', displayName: 'Crédit Agricole', badge: 'CA',         color: '#00A651', brandColor: '#00A651', brandRgb: { r: 0,   g: 166, b: 81  }, logoFile: '/bank-logos/credit-agri.svg', bg: '#dcfce7' },
  { id: 'citi',        displayName: 'Citi',            badge: 'Citi',       color: '#003d7a', brandColor: '#003d7a', brandRgb: { r: 0,   g: 61,  b: 122 }, logoFile: '/bank-logos/citi.svg',        bg: '#dbeafe' },
  { id: 'nest',        displayName: 'Nest Bank',       badge: 'Nest',       color: '#E84E1B', brandColor: '#E84E1B', brandRgb: { r: 232, g: 78,  b: 27  }, logoFile: '/bank-logos/nest.png',        bg: '#fff7ed' },
  { id: 'velobank',    displayName: 'VeloBank',        badge: 'Velo',       color: '#3DB843', brandColor: '#3DB843', brandRgb: { r: 61,  g: 184, b: 67  }, logoFile: '/bank-logos/velobank.svg',    bg: '#f0fdf4' },
];

// ─── Lookup helpers ───────────────────────────────────────────────────────────
export function getInstitutionById(id: string): BankInstitution | undefined {
  return INSTITUTIONS.find((i) => i.id === id);
}

export function resolveInstitutionKey(provider?: string): string | null {
  const raw = (provider || '').trim().toLowerCase();
  if (!raw) return null;
  if (INSTITUTIONS.some((i) => i.id === raw)) return raw;
  if (raw.includes('millennium')) return 'millennium';
  if (raw.includes('pekao'))      return 'pekao';
  if (raw.includes('citi'))       return 'citi';
  if (raw.includes('pko'))        return 'pko-bp';
  if (raw.includes('mbank'))      return 'mbank';
  if (raw.includes('santander'))  return 'santander';
  if (raw.includes('ing'))        return 'ing';
  if (raw.includes('alior'))      return 'alior';
  if (raw.includes('bnp'))        return 'bnp';
  if (raw.includes('credit') || raw.includes('agri')) return 'credit-agri';
  if (raw.includes('nest'))       return 'nest';
  if (raw.includes('velo'))       return 'velobank';
  return null;
}

export function getInstitutionByProvider(provider?: string): BankInstitution | undefined {
  const key = resolveInstitutionKey(provider);
  return key ? getInstitutionById(key) : undefined;
}

/** Short label: the acronym, or the first letter of the name when the acronym is missing. */
export function displayAcronym(name: string, acronym?: string | null): string {
  const short = acronym?.trim();
  if (short) return short;
  const letter = name.trim().charAt(0);
  return letter ? letter.toUpperCase() : '';
}

// ─── Full-size marks (institution picker cards) ───────────────────────────────
function FullMark({ id, name, badge, brandColor }: { id: string; name: string; badge: string; brandColor: string }) {
  switch (id) {
    case 'pko-bp':
      return (
        <img src="/bank-logos/pko-bp.svg" alt="PKO Bank Polski" className="h-8 w-auto object-contain" draggable={false} />
      );
    case 'pekao':
      return (
        <img src="/bank-logos/pekao.svg" alt="Bank Pekao" className="h-8 w-auto object-contain" draggable={false} />
      );
    case 'mbank':
      return (
        <img src="/bank-logos/mbank.svg" alt="mBank" className="h-8 w-auto object-contain" draggable={false} />
      );
    case 'ing':
      return (
        <img src="/bank-logos/ing.svg" alt="ING Bank Śląski" className="h-8 w-auto object-contain" draggable={false} />
      );
    case 'santander':
      return (
        <img src="/bank-logos/santander.svg" alt="Santander" className="h-8 w-auto object-contain" draggable={false} />
      );
    case 'millennium':
      return (
        <img src="/bank-logos/millennium.svg" alt="Bank Millennium" className="h-8 w-auto object-contain" draggable={false} />
      );
    case 'alior':
      return (
        <img src="/bank-logos/alior.svg" alt="Alior Bank" className="h-8 w-auto object-contain" draggable={false} />
      );
    case 'credit-agri':
      return (
        <img src="/bank-logos/credit-agri.svg" alt="Crédit Agricole" className="h-8 w-auto object-contain" draggable={false} />
      );
    case 'citi':
      return (
        <div className="relative text-center leading-tight">
          <span className="text-[#1d4ed8] text-[9px] font-medium">płacę z</span>
          <div className="relative inline-block">
            <span className="text-[#003d7a] text-[17px] font-semibold tracking-tight">iPKO</span>
            <span className="absolute left-[2px] top-0 w-2 h-2 rounded-full bg-[#ef4444]" />
          </div>
        </div>
      );
    case 'bnp':
      return (
        <img src="/bank-logos/bnp.svg" alt="BNP Paribas" className="h-8 w-auto object-contain" draggable={false} />
      );
    case 'nest':
      return (
        <img src="/bank-logos/nest.png" alt="Nest Bank" className="h-8 w-auto object-contain" draggable={false} />
      );
    case 'velobank':
      return (
        <img src="/bank-logos/velobank.svg" alt="VeloBank" className="h-8 w-auto object-contain" draggable={false} />
      );
    default:
      return (
        <span className="text-sm font-bold tracking-wide" style={{ color: brandColor }}>
          {displayAcronym(name, badge)}
        </span>
      );
  }
}

// ─── Compact marks (transaction chip, ~16px height) ───────────────────────────
function CompactMark({ id, name, badge, brandColor, logoFile }: { id: string; name: string; badge: string; brandColor: string; logoFile?: string }) {
  // Banks with a real logo file always use it in compact mode
  if (logoFile) {
    return <img src={logoFile} alt={badge} className="h-4 w-auto object-contain" draggable={false} />;
  }
  switch (id) {
    case 'pko-bp':
      return (
        <div className="flex items-center gap-1 leading-none">
          <span className="relative inline-flex w-2.5 h-3 items-end justify-center shrink-0">
            <span className="w-2 h-2 border-[1.5px] border-[#0b4ea2] rounded-full block" />
            <span className="absolute -top-px w-1 h-1 rounded-full bg-[#ef4444]" />
          </span>
          <span className="text-[#0b4ea2] text-[8px] font-bold tracking-tight leading-none">PKO</span>
        </div>
      );
    case 'mbank':
      return (
        <div className="flex items-center gap-1 leading-none">
          <span className="flex flex-col gap-[1.5px]">
            <span className="w-2.5 h-[2.5px] bg-[#ef4444] rounded-sm" />
            <span className="w-2.5 h-[2.5px] bg-[#f59e0b] rounded-sm" />
            <span className="w-2.5 h-[2.5px] bg-[#16a34a] rounded-sm" />
          </span>
          <span className="text-[#e2001a] text-[9px] font-bold leading-none">m</span>
        </div>
      );
    case 'ing':
      return (
        <div className="px-1.5 py-[2px] rounded bg-[#ff6200] text-black text-[8px] font-bold leading-none">
          ING
        </div>
      );
    case 'santander':
      return (
        <div className="w-4 h-4 rounded-full bg-[#ec0000] flex items-center justify-center">
          <span className="text-white text-[8px] font-bold leading-none">S</span>
        </div>
      );
    case 'alior':
      return (
        <div className="px-1.5 py-[2px] rounded bg-[#8b4513] text-white text-[7px] font-bold leading-none tracking-tight">
          ALIOR
        </div>
      );
    case 'credit-agri':
      return (
        <div className="px-1.5 py-[2px] rounded border text-[7px] font-bold leading-none" style={{ borderColor: '#00915a', color: '#00915a' }}>
          CA
        </div>
      );
    case 'bnp':
      return (
        <div className="flex items-center gap-1 leading-none">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#00965e] inline-block shrink-0" />
          <span className="text-[#00965e] text-[7px] font-bold leading-none">BNP</span>
        </div>
      );
    case 'nest':
      return (
        <div className="flex items-center gap-1 leading-none">
          <span className="w-2.5 h-2.5 rounded-full border border-[#6b4f3f] shrink-0" />
          <span className="text-[9px] font-medium italic tracking-tight text-[#6b4f3f] leading-none">nest</span>
        </div>
      );
    case 'velobank':
      return (
        <div className="flex items-center gap-[2px] leading-none">
          <span className="px-[3px] py-[2px] rounded-sm bg-[#6d28d9] text-white text-[6px] font-bold">V</span>
          <span className="px-[3px] py-[2px] rounded-sm bg-[#6d28d9] text-white text-[6px] font-bold">E</span>
          <span className="px-[3px] py-[2px] rounded-sm bg-[#6d28d9] text-white text-[6px] font-bold">L</span>
        </div>
      );
    default:
      return (
        <span className="text-[8px] font-extrabold leading-none tracking-tight" style={{ color: brandColor }}>
          {displayAcronym(name, badge)}
        </span>
      );
  }
}

// ─── BankMark component ───────────────────────────────────────────────────────
export function BankMark({ institutionId, compact = false }: { institutionId: string; compact?: boolean }) {
  const inst = getInstitutionById(institutionId);
  if (!inst) return null;
  if (compact) {
    return <CompactMark id={inst.id} name={inst.displayName} badge={inst.badge} brandColor={inst.brandColor} logoFile={inst.logoFile} />;
  }
  return <FullMark id={inst.id} name={inst.displayName} badge={inst.badge} brandColor={inst.brandColor} />;
}

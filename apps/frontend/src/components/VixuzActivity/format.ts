/**
 * Adapters from API data (Transaction / transaction items) to what the
 * Vixuz Activity mockup displays. The mockup's structure is the source of truth:
 * these helpers bend the data to it, never the other way round.
 */
import { getCurrencySymbol } from '../../lib/currency';
import type { Transaction } from '../../data/transactions';

// ── Money: mockup style "zł 1 250 000,62" / summary "zł 8 000 000" ─────────────
function groupThousands(intPart: string) {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function money(amount: number, currency = 'PLN', decimals = 2): string {
  const abs = Math.abs(amount);
  const [int, frac] = abs.toFixed(decimals).split('.');
  const symbol = getCurrencySymbol(currency);
  return `${symbol} ${groupThousands(int)}${frac ? `,${frac}` : ''}`;
}

/** Sub-item amount: number only, "16,99" */
export function plainAmount(amount: number): string {
  const [int, frac] = Math.abs(amount).toFixed(2).split('.');
  return `${groupThousands(int)},${frac}`;
}

// ── Dates: "Wed, Dec 2" (group header) / "Wed, Dec 2, 2026" (sheet) ───────────
export function dateHeader(iso?: string): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(iso));
}

export function dateLong(iso?: string): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso));
}

// ── Category → mockup chip ───────────────────────────────────────────────────
const CHIP_RULES: Array<[RegExp, string]> = [
  [/grocer|food|supermarket|bakery|snack|beverage/i, 'groceries'],
  [/household|home|cleaning|furniture/i, 'household'],
  [/gym|fitness|sport/i, 'gym'],
  [/disposal|deposit|recycl|bottle/i, 'disposal'],
  [/transport|taxi|uber|fuel|gas|car|parking|train|bus|commut/i, 'transport'],
  [/freelance|salary|income|wage|payroll/i, 'freelance'],
  [/health|medical|pharmacy|doctor|dental|insurance/i, 'health'],
  [/dining|restaurant|cafe|coffee|bar\b/i, 'dining'],
  [/travel|hotel|flight|trip|vacation/i, 'travel'],
];

export function chipClass(category?: string): string {
  if (!category) return 'chip-uncat';
  const hit = CHIP_RULES.find(([re]) => re.test(category));
  return `chip-${hit ? hit[1] : 'misc'}`;
}

export function chipLabel(category?: string): string {
  if (!category) return 'Uncategorized';
  const lower = category.toLowerCase();
  if (/misc/.test(lower)) return 'Miscel';
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

// ── Merchant icon (API has no logo yet → mockup's initial tile) ──────────────
const KNOWN_BRANDS: Array<[RegExp, { bg: string; fg: string }]> = [
  [/lidl/i, { bg: '#0050AA', fg: '#FFF000' }],
  [/żabka|zabka/i, { bg: '#00861e', fg: '#fff' }],
  [/uber/i, { bg: '#fff', fg: '#000' }],
  [/revolut/i, { bg: '#fff', fg: '#1a1a1a' }],
  [/millennium/i, { bg: '#E3195A', fg: '#fff' }],
  [/biedronka/i, { bg: '#E30613', fg: '#FFE600' }],
  [/orlen/i, { bg: '#E30613', fg: '#fff' }],
];
const PALETTE = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#059669', '#0891b2', '#ca8a04', '#4f46e5'];

function hexColor(value?: string | null): string | undefined {
  const c = value?.trim();
  return c && /^#[0-9a-f]{6}$/i.test(c) ? c : undefined;
}

export function merchantTile(
  name: string,
  account?: string,
  acronym?: string | null,
  colors?: { primary?: string | null; secondary?: string | null },
): { initial: string; bg: string; fg: string } {
  const label = name.trim() || '?';
  // Transfers have no merchant: the mockup shows the bank's tile
  const brandSource = /^transfer/i.test(label) && account ? account : label;
  const brand = KNOWN_BRANDS.find(([re]) => re.test(brandSource))?.[1];
  const custom = acronym?.trim().slice(0, 5);
  const initial = custom || (brand && brandSource !== label ? brandSource : label).charAt(0).toUpperCase();
  const fallback = brand ?? (() => {
    let h = 0;
    for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return { bg: PALETTE[h % PALETTE.length], fg: '#fff' };
  })();
  return {
    initial,
    bg: hexColor(colors?.primary) || fallback.bg,
    fg: hexColor(colors?.secondary) || fallback.fg,
  };
}

/** Five letters need a smaller tile than a single initial. */
export function acronymSize(text: string): number | undefined {
  if (text.length > 3) return 9;
  if (text.length > 1) return 12;
  return undefined;
}

// ── Row text ─────────────────────────────────────────────────────────────────
export function txName(tx: Transaction): string {
  return tx.merchant || tx.description || 'Transaction';
}

export function badgeCount(count: number): string {
  return count > 99 ? '99+' : String(count);
}

export function qtyLabel(quantity?: number | null, unitPrice?: number | null): string {
  const q = quantity ?? 1;
  if (unitPrice != null && q !== 1) return `${Number(q.toFixed(3))} × ${Number(unitPrice.toFixed(2))}`;
  return `${Number(q.toFixed(3))} ×`;
}

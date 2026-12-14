/**
 * Category colours are managed by the app, not the user: every top-level
 * category gets its own colour, and a subcategory shows its parent's.
 * The palette is ordered so that colours next to each other in the list are
 * far apart on the colour wheel (blue, orange, green, pink, ...).
 */
export const CATEGORY_PALETTE = [
  '#3b82f6', // blue
  '#f97316', // orange
  '#22c55e', // green
  '#ec4899', // pink
  '#eab308', // yellow
  '#a855f7', // purple
  '#14b8a6', // teal
  '#ef4444', // red
  '#84cc16', // lime
  '#6366f1', // indigo
  '#06b6d4', // cyan
  '#f43f5e', // rose
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#10b981', // emerald
  '#d946ef', // fuchsia
  '#0ea5e9', // sky
  '#fb7185', // light rose
];

/** Grey for spending with no category. Not in the palette, so never a category's colour. */
export const UNCATEGORIZED_COLOR = '#6b7280';

export function normalizeColor(color?: string | null): string {
  return (color ?? '').trim().toLowerCase();
}

function hslToHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/**
 * The first palette colour nobody uses. Past the palette, new hues are made
 * by stepping round the colour wheel by the golden angle, which keeps them
 * apart.
 */
export function nextFreeColor(used: Iterable<string>): string {
  const taken = new Set(Array.from(used, normalizeColor));
  for (const color of CATEGORY_PALETTE) {
    if (!taken.has(color)) return color;
  }
  for (let i = 0; i < 360; i += 1) {
    const color = hslToHex((i * 137.508 + 20) % 360, 0.65, 0.55);
    if (!taken.has(color)) return color;
  }
  return CATEGORY_PALETTE[0];
}

interface ColoredCategory {
  id: string;
  color?: string | null;
  createdAt?: string | null;
}

/**
 * One distinct colour per category, in list order: the first category with a
 * colour keeps it, a later one with the same colour (or none) gets the next
 * free one. "First" is the oldest category, so the one you made first keeps
 * its colour. Used to show colours and to find the categories to fix.
 */
export function uniqueCategoryColors(categories: ColoredCategory[]): Map<string, string> {
  const result = new Map<string, string>();
  const taken = new Set<string>();
  const later: ColoredCategory[] = [];
  const oldestFirst = categories
    .map((cat, index) => ({ cat, index }))
    .sort((a, b) => (a.cat.createdAt ?? '').localeCompare(b.cat.createdAt ?? '') || a.index - b.index)
    .map(({ cat }) => cat);
  for (const cat of oldestFirst) {
    const color = normalizeColor(cat.color);
    if (color && !taken.has(color)) {
      taken.add(color);
      result.set(cat.id, color);
    } else {
      later.push(cat);
    }
  }
  for (const cat of later) {
    const color = nextFreeColor(taken);
    taken.add(color);
    result.set(cat.id, color);
  }
  return result;
}

/**
 * The category's colour behind its icon, so every row shows its colour (and a
 * repeat is easy to spot) even when the progress bar is empty. A subcategory
 * shows its parent's colour, fainter.
 */
export function colorTile(color: string | undefined, faint = false): { backgroundColor: string; boxShadow: string } {
  const hex = /^#[0-9a-f]{6}$/i.test(color ?? '') ? color! : '#4e617d';
  return {
    backgroundColor: `${hex}${faint ? '14' : '24'}`,
    boxShadow: `inset 0 0 0 1px ${hex}${faint ? '40' : '73'}`,
  };
}


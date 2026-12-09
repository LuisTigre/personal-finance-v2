/**
 * Date presets for the transaction filters (Filter & Sort → Date).
 * Ranges are computed from today, in local time, with weeks starting on Monday.
 * A date filter's id is the preset key, so the same preset can't be added twice.
 */

export type DatePresetKey =
  | 'this-week'
  | 'last-week'
  | 'this-month'
  | 'last-month'
  | 'last-30-days'
  | 'this-year'
  | 'last-year'
  | 'last-365-days';

export interface DatePreset {
  key: DatePresetKey;
  label: string;
  /** Inclusive local-day bounds. */
  start: Date;
  end: Date;
  /** Short text shown next to the label, e.g. "Dec 1 – Today". */
  range: string;
}

const PRESETS: Array<{ key: DatePresetKey; label: string }> = [
  { key: 'this-week', label: 'This week' },
  { key: 'last-week', label: 'Last week' },
  { key: 'this-month', label: 'This month' },
  { key: 'last-month', label: 'Last month' },
  { key: 'last-30-days', label: 'Last 30 days' },
  { key: 'this-year', label: 'This year' },
  { key: 'last-year', label: 'Last year' },
  { key: 'last-365-days', label: 'Last 365 days' },
];

const day = (y: number, m: number, d: number) => new Date(y, m, d);
const addDays = (date: Date, n: number) => day(date.getFullYear(), date.getMonth(), date.getDate() + n);
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

function bounds(key: DatePresetKey, today: Date): [Date, Date] {
  const y = today.getFullYear();
  const m = today.getMonth();
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  switch (key) {
    case 'this-week': return [monday, today];
    case 'last-week': return [addDays(monday, -7), addDays(monday, -1)];
    case 'this-month': return [day(y, m, 1), today];
    case 'last-month': return [day(y, m - 1, 1), day(y, m, 0)];
    case 'last-30-days': return [addDays(today, -29), today];
    case 'this-year': return [day(y, 0, 1), today];
    case 'last-year': return [day(y - 1, 0, 1), day(y - 1, 11, 31)];
    case 'last-365-days': return [addDays(today, -364), today];
  }
}

function rangeText(key: DatePresetKey, start: Date, end: Date, today: Date): string {
  if (key === 'last-year') return String(start.getFullYear());
  const withYear = start.getFullYear() !== today.getFullYear() || key === 'this-year' || key === 'last-365-days';
  const fmt = (d: Date, year: boolean) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) });
  const from = fmt(start, withYear);
  const to = sameDay(end, today) ? 'Today' : fmt(end, end.getFullYear() !== today.getFullYear());
  return sameDay(start, end) ? (to === 'Today' ? 'Today' : from) : `${from} – ${to}`;
}

export function getDatePresets(now = new Date()): DatePreset[] {
  const today = day(now.getFullYear(), now.getMonth(), now.getDate());
  return PRESETS.map(({ key, label }) => {
    const [start, end] = bounds(key, today);
    return { key, label, start, end, range: rangeText(key, start, end, today) };
  });
}

/** True when the transaction date falls inside the preset (unknown presets match everything). */
export function inDatePreset(key: string, txDate: string | undefined, now = new Date()): boolean {
  const preset = getDatePresets(now).find((p) => p.key === key);
  if (!preset) return true;
  if (!txDate) return false;
  // A bare YYYY-MM-DD is a local day, not UTC midnight.
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(txDate);
  const parsed = ymd ? day(+ymd[1], +ymd[2] - 1, +ymd[3]) : new Date(txDate);
  if (Number.isNaN(parsed.getTime())) return false;
  const d = day(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  return d >= preset.start && d <= preset.end;
}

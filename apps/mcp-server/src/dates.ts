/**
 * Turns the user's local dates ("2026-12-15", "2026-12-15T18:05") into UTC
 * instants for the backend, using the user's time zone (default Europe/Warsaw).
 */

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_TIME = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/;

/** Minutes the zone is ahead of UTC at the given instant. */
function offsetMinutes(utcMillis: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcMillis));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - utcMillis) / 60000);
}

function zoned(y: number, m: number, d: number, h: number, min: number, s: number, timeZone: string): Date {
  const guess = Date.UTC(y, m - 1, d, h, min, s);
  let result = guess - offsetMinutes(guess, timeZone) * 60000;
  // Second pass settles the offset near a daylight-saving change.
  result = guess - offsetMinutes(result, timeZone) * 60000;
  return new Date(result);
}

/** Start of a local day, as an ISO instant. */
export function startOfDay(day: string, timeZone: string): string {
  const match = DAY.exec(day);
  if (!match) {
    throw new Error(`Use the date format YYYY-MM-DD (got "${day}").`);
  }
  return zoned(+match[1], +match[2], +match[3], 0, 0, 0, timeZone).toISOString();
}

/** Start of the day after a local day: an exclusive end for "up to and including". */
export function endOfDay(day: string, timeZone: string): string {
  const start = new Date(startOfDay(day, timeZone));
  const next = new Date(start.getTime() + 36 * 3600 * 1000);
  return startOfDay(localDay(next, timeZone), timeZone);
}

/** A receipt date: a day, a local date and time, or a full ISO instant. */
export function receiptInstant(value: string, timeZone: string): string {
  const trimmed = value.trim();
  if (DAY.test(trimmed)) {
    // No time on the receipt: midday keeps it on the same local day.
    const match = DAY.exec(trimmed)!;
    return zoned(+match[1], +match[2], +match[3], 12, 0, 0, timeZone).toISOString();
  }
  const local = LOCAL_TIME.exec(trimmed);
  if (local) {
    return zoned(+local[1], +local[2], +local[3], +local[4], +local[5], +(local[6] ?? 0), timeZone).toISOString();
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed) || !/[zZ]|[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    throw new Error(`Use YYYY-MM-DD or YYYY-MM-DDTHH:mm for the receipt date (got "${value}").`);
  }
  return new Date(parsed).toISOString();
}

/** Local calendar day of an instant, as YYYY-MM-DD. */
export function localDay(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/** First day of the current local month, as YYYY-MM-DD. */
export function firstOfMonth(now: Date, timeZone: string): string {
  return `${localDay(now, timeZone).slice(0, 7)}-01`;
}

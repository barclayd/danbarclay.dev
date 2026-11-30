// Everything runs on the flat's clock, wherever the viewer is.
export const ZONE = 'Europe/London';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export type LocalDate = { y: number; m: number; d: number };

export type LocalParts = LocalDate & {
  hour: number;
  minute: number;
  second: number;
  /** 0 = Monday ... 6 = Sunday */
  weekday: number;
};

const partsFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function londonParts(ms: number): LocalParts {
  const p: Record<string, number> = {};
  for (const { type, value } of partsFormat.formatToParts(ms)) {
    if (type !== 'literal') p[type] = Number(value);
  }
  const date = { y: p.year, m: p.month, d: p.day };
  return {
    ...date,
    hour: p.hour,
    minute: p.minute,
    second: p.second,
    weekday: weekdayOf(date),
  };
}

/** Minutes the flat's clock is ahead of UTC at this instant (0 or 60). */
function offsetMinutes(ms: number): number {
  const p = londonParts(ms);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / MINUTE);
}

/** The instant a wall-clock time happens in London. */
export function londonToUtc(date: LocalDate, minutes: number): number {
  const guess = Date.UTC(date.y, date.m - 1, date.d, 0, minutes);
  const first = offsetMinutes(guess - offsetMinutes(guess) * MINUTE);
  return guess - first * MINUTE;
}

export function addDays(date: LocalDate, n: number): LocalDate {
  const t = new Date(Date.UTC(date.y, date.m - 1, date.d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

export function weekdayOf(date: LocalDate): number {
  return (new Date(Date.UTC(date.y, date.m - 1, date.d)).getUTCDay() + 6) % 7;
}

export function sameDate(a: LocalDate, b: LocalDate): boolean {
  return a.y === b.y && a.m === b.m && a.d === b.d;
}

export function startOfDay(ms: number): number {
  return londonToUtc(londonParts(ms), 0);
}

export function startOfWeek(ms: number): number {
  const p = londonParts(ms);
  return londonToUtc(addDays(p, -p.weekday), 0);
}

export function startOfMonth(ms: number): number {
  const p = londonParts(ms);
  return londonToUtc({ y: p.y, m: p.m, d: 1 }, 0);
}

export function endOfDay(ms: number): number {
  return londonToUtc(addDays(londonParts(ms), 1), 0);
}

/** "06:45" => 405 */
export function parseClock(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

const clockFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function formatClock(ms: number): string {
  return clockFormat.format(ms);
}

const weekdayFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  weekday: 'long',
});

/** "today", "tomorrow" or the weekday name, relative to now. */
export function formatDay(ms: number, now: number): string {
  const day = londonParts(ms);
  const today = londonParts(now);
  if (sameDate(day, today)) return 'today';
  if (sameDate(day, addDays(today, 1))) return 'tomorrow';
  return weekdayFormat.format(ms);
}

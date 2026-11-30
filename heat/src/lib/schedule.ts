import type { Overrides, Settings } from './settings';
import { addDays, DAY, londonParts, londonToUtc, parseClock, type LocalDate } from './time';

export type Interval = { start: number; end: number };

export function merge(intervals: Interval[]): Interval[] {
  const sorted = intervals.filter((i) => i.end > i.start).sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
    else out.push({ ...i });
  }
  return out;
}

function subtract(intervals: Interval[], cut: Interval): Interval[] {
  return intervals.flatMap((i) => {
    if (cut.end <= i.start || cut.start >= i.end) return [i];
    const parts: Interval[] = [];
    if (cut.start > i.start) parts.push({ start: i.start, end: cut.start });
    if (cut.end < i.end) parts.push({ start: cut.end, end: i.end });
    return parts;
  });
}

/** The timer's on-periods for one day. A slot whose off time is earlier than its on time runs past midnight. */
function dayIntervals(date: LocalDate, weekday: number, settings: Settings): Interval[] {
  return settings.schedule[weekday].flatMap((slot) => {
    const on = parseClock(slot.on);
    const off = parseClock(slot.off);
    if (on === null || off === null || on === off) return [];
    const start = londonToUtc(date, on);
    const end = londonToUtc(off > on ? date : addDays(date, 1), off);
    return [{ start, end }];
  });
}

/**
 * When the heating runs between two instants: the timer, minus time away,
 * plus any boosts.
 */
export function heatingIntervals(settings: Settings, overrides: Overrides, from: number, to: number): Interval[] {
  // Start a day early so a slot running past midnight is caught.
  let date = addDays(londonParts(from), -1);
  const last = londonParts(to);
  const timer: Interval[] = [];
  for (let guard = 0; guard < 400; guard++) {
    const weekday = (new Date(Date.UTC(date.y, date.m - 1, date.d)).getUTCDay() + 6) % 7;
    timer.push(...dayIntervals(date, weekday, settings));
    if (date.y === last.y && date.m === last.m && date.d === last.d) break;
    date = addDays(date, 1);
  }

  let intervals = merge(timer);
  for (const away of overrides.away) {
    intervals = subtract(intervals, { start: away.start, end: away.end ?? Infinity });
  }
  const boosts = overrides.boosts
    .filter((b) => b.end !== null)
    .map((b) => ({ start: b.start, end: b.end as number }));

  return merge([...intervals, ...boosts])
    .map((i) => ({ start: Math.max(i.start, from), end: Math.min(i.end, to) }))
    .filter((i) => i.end > i.start);
}

export type Status =
  | { kind: 'on'; since: number; until: number; boost: boolean }
  | { kind: 'off'; since: number; next: number | null }
  | { kind: 'away'; since: number };

const LOOK = 8 * DAY;

export function statusAt(settings: Settings, overrides: Overrides, now: number): Status {
  const intervals = heatingIntervals(settings, overrides, now - LOOK, now + LOOK);
  const current = intervals.find((i) => i.start <= now && now < i.end);

  if (current) {
    const boost = overrides.boosts.some((b) => b.start <= now && (b.end ?? 0) > now);
    // The window may be clipped by the lookahead; that's fine for display.
    return { kind: 'on', since: current.start, until: current.end, boost };
  }

  const away = overrides.away.find((p) => p.start <= now && (p.end === null || p.end > now));
  if (away) return { kind: 'away', since: away.start };

  const previous = intervals.filter((i) => i.end <= now).pop();
  const next = intervals.find((i) => i.start > now);
  return {
    kind: 'off',
    since: previous?.end ?? now - DAY,
    next: next?.start ?? null,
  };
}

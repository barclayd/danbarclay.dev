import { TARIFF, THERMOSTAT } from './plan';
import { DAY, HOUR, parseClock } from './time';

export type Slot = { on: string; off: string };

export type Settings = {
  thermostat: number;
  /** Index 0 = Monday ... 6 = Sunday. */
  schedule: Slot[][];
  /** Pence per kWh of gas. */
  gasRate: number;
  /** Boiler efficiency as a percentage. */
  efficiency: number;
  includeHotWater: boolean;
  /** kWh of gas a day for hot water. */
  hotWater: number;
  includeStanding: boolean;
  /** Gas standing charge, pence a day. */
  standingCharge: number;
};

export type Period = { start: number; end: number | null };

export type Overrides = {
  boosts: Period[];
  away: Period[];
};

const outDay: Slot[] = [
  { on: '06:45', off: '07:30' },
  { on: '18:00', off: '22:00' },
];
const homeDay: Slot[] = [{ on: '06:45', off: '22:00' }];
const weekend: Slot[] = [{ on: '07:30', off: '22:30' }];

export const DEFAULT_SETTINGS: Settings = {
  thermostat: THERMOSTAT.setting,
  schedule: [outDay, outDay, homeDay, outDay, homeDay, weekend, weekend],
  gasRate: TARIFF.gasRate,
  efficiency: 88,
  includeHotWater: true,
  hotWater: 4,
  includeStanding: true,
  // The plan only gives £172 a year for both fuels. Split in the same ratio
  // as the price cap's standing charges, gas comes to about 18p a day.
  standingCharge: 18,
};

export const BOOST_LENGTH = HOUR;
export const MAX_SLOTS = 4;

const SETTINGS_KEY = 'heat:settings:v2';
/** v1 saved the plan's settings on every load, back when the plan said 19°C. */
const OLD_SETTINGS_KEY = 'heat:settings:v1';
const OVERRIDES_KEY = 'heat:overrides:v1';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or storage full: settings last for this visit only.
  }
}

function remove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing saved to remove.
  }
}

const clamp = (n: unknown, min: number, max: number, fallback: number) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;

function cleanSlots(value: unknown, fallback: Slot[]): Slot[] {
  if (!Array.isArray(value)) return fallback;
  return value
    .filter(
      (s): s is Slot =>
        !!s && typeof s.on === 'string' && typeof s.off === 'string' && parseClock(s.on) !== null && parseClock(s.off) !== null,
    )
    .slice(0, MAX_SLOTS);
}

export function sanitiseSettings(value: Partial<Settings> | null): Settings {
  const d = DEFAULT_SETTINGS;
  if (!value || typeof value !== 'object') return d;
  const schedule = Array.isArray(value.schedule) && value.schedule.length === 7 ? value.schedule : d.schedule;
  return {
    thermostat: clamp(value.thermostat, 10, 25, d.thermostat),
    schedule: schedule.map((day, i) => cleanSlots(day, d.schedule[i])),
    gasRate: clamp(value.gasRate, 1, 50, d.gasRate),
    efficiency: clamp(value.efficiency, 50, 100, d.efficiency),
    includeHotWater: typeof value.includeHotWater === 'boolean' ? value.includeHotWater : d.includeHotWater,
    hotWater: clamp(value.hotWater, 0, 30, d.hotWater),
    includeStanding: typeof value.includeStanding === 'boolean' ? value.includeStanding : d.includeStanding,
    standingCharge: clamp(value.standingCharge, 0, 100, d.standingCharge),
  };
}

const sameSettings = (a: Settings, b: Settings) => JSON.stringify(a) === JSON.stringify(b);

export function loadSettings(): Settings {
  const saved = read<Partial<Settings>>(SETTINGS_KEY);
  if (saved) return sanitiseSettings(saved);
  const old = sanitiseSettings(read<Partial<Settings>>(OLD_SETTINGS_KEY));
  // 19°C with nothing else changed is the old plan, saved on first load, not a choice.
  return sameSettings(old, { ...DEFAULT_SETTINGS, thermostat: 19 }) ? DEFAULT_SETTINGS : old;
}

/**
 * Only settings that differ from the plan are kept, so a device that hasn't
 * changed anything follows the plan when it changes.
 */
export function saveSettings(settings: Settings) {
  remove(OLD_SETTINGS_KEY);
  if (sameSettings(settings, DEFAULT_SETTINGS)) remove(SETTINGS_KEY);
  else write(SETTINGS_KEY, settings);
}

const cleanPeriods = (value: unknown): Period[] =>
  Array.isArray(value)
    ? value.filter(
        (p): p is Period =>
          !!p && typeof p.start === 'number' && (p.end === null || typeof p.end === 'number'),
      )
    : [];

/** Overrides only matter for this month's spend, so anything older than 40 days is dropped. */
export function pruneOverrides(overrides: Overrides, now: number): Overrides {
  const cutoff = now - 40 * DAY;
  const keep = (p: Period) => p.end === null || p.end > cutoff;
  return { boosts: overrides.boosts.filter(keep), away: overrides.away.filter(keep) };
}

export function loadOverrides(now: number): Overrides {
  const raw = read<Partial<Overrides>>(OVERRIDES_KEY);
  return pruneOverrides({ boosts: cleanPeriods(raw?.boosts), away: cleanPeriods(raw?.away) }, now);
}

export function saveOverrides(overrides: Overrides) {
  write(OVERRIDES_KEY, overrides);
}

export function isAway(overrides: Overrides, now: number): boolean {
  return overrides.away.some((p) => p.start <= now && (p.end === null || p.end > now));
}

export function setAway(overrides: Overrides, away: boolean, now: number): Overrides {
  if (away === isAway(overrides, now)) return overrides;
  // Going away ends a running boost too, or the boost would keep the heating on.
  if (away) return { ...cancelBoost(overrides, now), away: [...overrides.away, { start: now, end: null }] };
  return {
    ...overrides,
    away: overrides.away.map((p) => (p.start <= now && (p.end === null || p.end > now) ? { ...p, end: now } : p)),
  };
}

export function startBoost(overrides: Overrides, now: number): Overrides {
  return { ...overrides, boosts: [...overrides.boosts, { start: now, end: now + BOOST_LENGTH }] };
}

export function cancelBoost(overrides: Overrides, now: number): Overrides {
  return {
    ...overrides,
    boosts: overrides.boosts.map((p) => (p.start <= now && (p.end ?? Infinity) > now ? { ...p, end: now } : p)),
  };
}

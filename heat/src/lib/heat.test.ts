import { describe, expect, test } from 'bun:test';
import { heatingPence, heatingPencePerHour, spendPence } from './cost';
import { heatingIntervals, statusAt } from './schedule';
import { DEFAULT_SETTINGS, setAway, startBoost, type Overrides } from './settings';
import { HOUR, londonToUtc, startOfMonth, startOfWeek } from './time';

const none: Overrides = { boosts: [], away: [] };
const at = (iso: string) => Date.parse(iso);

describe('london time', () => {
  test('winter is GMT', () => {
    expect(londonToUtc({ y: 2026, m: 11, d: 30 }, 18 * 60)).toBe(at('2026-11-30T18:00:00Z'));
  });

  test('summer is BST', () => {
    expect(londonToUtc({ y: 2026, m: 7, d: 1 }, 18 * 60)).toBe(at('2026-07-01T17:00:00Z'));
  });

  test('clocks going back and forward', () => {
    expect(londonToUtc({ y: 2026, m: 10, d: 25 }, 7 * 60 + 30)).toBe(at('2026-10-25T07:30:00Z'));
    expect(londonToUtc({ y: 2027, m: 3, d: 28 }, 7 * 60 + 30)).toBe(at('2027-03-28T06:30:00Z'));
  });

  test('weeks start on Monday and months on the 1st', () => {
    expect(startOfWeek(at('2026-11-29T12:00:00Z'))).toBe(at('2026-11-23T00:00:00Z'));
    expect(startOfMonth(at('2026-07-15T12:00:00Z'))).toBe(at('2026-06-30T23:00:00Z'));
  });
});

describe('the default timer', () => {
  test('out days are off at lunchtime and back on at 18:00', () => {
    const s = statusAt(DEFAULT_SETTINGS, none, at('2026-11-30T12:00:00Z'));
    expect(s).toMatchObject({ kind: 'off', since: at('2026-11-30T07:30:00Z'), next: at('2026-11-30T18:00:00Z') });
  });

  test('out days run 18:00 to 22:00', () => {
    const s = statusAt(DEFAULT_SETTINGS, none, at('2026-11-30T19:00:00Z'));
    expect(s).toMatchObject({ kind: 'on', since: at('2026-11-30T18:00:00Z'), until: at('2026-11-30T22:00:00Z') });
  });

  test('working from home runs all day', () => {
    const s = statusAt(DEFAULT_SETTINGS, none, at('2026-12-02T12:00:00Z'));
    expect(s).toMatchObject({ kind: 'on', since: at('2026-12-02T06:45:00Z'), until: at('2026-12-02T22:00:00Z') });
  });

  test('Sunday night waits for Monday morning', () => {
    const s = statusAt(DEFAULT_SETTINGS, none, at('2026-11-29T23:00:00Z'));
    expect(s).toMatchObject({ kind: 'off', next: at('2026-11-30T06:45:00Z') });
  });

  test('a slot can run past midnight', () => {
    const settings = { ...DEFAULT_SETTINGS, schedule: DEFAULT_SETTINGS.schedule.map(() => [{ on: '22:00', off: '01:00' }]) };
    const s = statusAt(settings, none, at('2026-11-30T00:30:00Z'));
    expect(s).toMatchObject({ kind: 'on', until: at('2026-11-30T01:00:00Z') });
  });
});

describe('overrides', () => {
  test('away mode replaces the timer', () => {
    const away = setAway(none, true, at('2026-11-30T08:00:00Z'));
    expect(statusAt(DEFAULT_SETTINGS, away, at('2026-11-30T19:00:00Z')).kind).toBe('away');
    const back = setAway(away, false, at('2026-11-30T18:30:00Z'));
    expect(statusAt(DEFAULT_SETTINGS, back, at('2026-11-30T19:00:00Z')).kind).toBe('on');
  });

  test('boost runs for an hour', () => {
    const now = at('2026-11-30T12:00:00Z');
    const boosted = startBoost(none, now);
    expect(statusAt(DEFAULT_SETTINGS, boosted, now + 1000)).toMatchObject({ kind: 'on', boost: true, until: now + HOUR });
    expect(statusAt(DEFAULT_SETTINGS, boosted, now + HOUR + 1000).kind).toBe('off');
  });

  test('going away ends a boost', () => {
    const now = at('2026-11-30T12:00:00Z');
    const away = setAway(startBoost(none, now), true, now + 1000);
    expect(statusAt(DEFAULT_SETTINGS, away, now + 2000).kind).toBe('away');
  });
});

describe('costs', () => {
  // The plan's cost estimates were made at 19°C.
  const at19 = { ...DEFAULT_SETTINGS, thermostat: 19 };

  test('an hour at 5°C outside costs about 9p at 19°C, as the plan says for January', () => {
    expect(heatingPencePerHour(at19, 5)).toBeCloseTo(8.65, 2);
  });

  test("the plan's 18.5°C costs a little less", () => {
    expect(heatingPencePerHour(DEFAULT_SETTINGS, 5)).toBeCloseTo(8.32, 2);
  });

  test('no heating cost when it is warm outside', () => {
    expect(heatingPencePerHour(DEFAULT_SETTINGS, 20)).toBe(0);
  });

  test('an out day in January costs about 45p of heating', () => {
    const from = at('2027-01-11T00:00:00Z');
    const to = at('2027-01-12T00:00:00Z');
    const intervals = heatingIntervals(at19, none, from, to);
    expect(heatingPence(intervals, from, to, at19, () => 5)).toBeCloseTo(41.1, 1);
  });

  test('hot water and the standing charge accrue through the day', () => {
    const from = at('2027-01-11T00:00:00Z');
    const intervals = heatingIntervals(DEFAULT_SETTINGS, none, from, from + 12 * HOUR);
    const half = spendPence(intervals, from, from + 12 * HOUR, DEFAULT_SETTINGS, () => 30);
    expect(half).toBeCloseTo((4 * 8.61 + 18) / 2, 5);
  });
});

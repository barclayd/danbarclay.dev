import { FREE_GAIN_K, HEAT_LOSS_W_PER_K } from './plan';
import type { Interval } from './schedule';
import type { Settings } from './settings';
import { DAY, HOUR } from './time';

export type TempAt = (ms: number) => number;

/** Pence to run the radiators for an hour at this outside temperature. */
export function heatingPencePerHour(settings: Settings, outside: number): number {
  const lift = Math.max(0, settings.thermostat - FREE_GAIN_K - outside);
  const heatKwh = (HEAT_LOSS_W_PER_K * lift) / 1000;
  return (heatKwh / (settings.efficiency / 100)) * settings.gasRate;
}

/** Space heating between two instants, priced hour by hour against the outside temperature. */
export function heatingPence(intervals: Interval[], from: number, to: number, settings: Settings, temp: TempAt): number {
  let pence = 0;
  for (const i of intervals) {
    let t = Math.max(i.start, from);
    const end = Math.min(i.end, to);
    while (t < end) {
      const hourEnd = Math.min(end, Math.floor(t / HOUR) * HOUR + HOUR);
      pence += heatingPencePerHour(settings, temp(t)) * ((hourEnd - t) / HOUR);
      t = hourEnd;
    }
  }
  return pence;
}

/** Hot water and the standing charge, which accrue whatever the heating does. */
export function dailyPence(settings: Settings): number {
  return (
    (settings.includeHotWater ? settings.hotWater * settings.gasRate : 0) +
    (settings.includeStanding ? settings.standingCharge : 0)
  );
}

export function fixedPence(from: number, to: number, settings: Settings): number {
  return Math.max(0, to - from) / DAY * dailyPence(settings);
}

export function spendPence(intervals: Interval[], from: number, to: number, settings: Settings, temp: TempAt): number {
  return heatingPence(intervals, from, to, settings, temp) + fixedPence(from, to, settings);
}

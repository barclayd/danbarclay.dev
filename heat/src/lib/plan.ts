// Figures from the heating plan (29 Nov 2026), the flat's EPC and the Fuse tariff.

export const THERMOSTAT = {
  setting: 18.5,
  /** What to turn it up to if either of you is cold at your desk. */
  fallback: 19,
} as const;

export const TARIFF = {
  supplier: 'Fuse Energy',
  name: 'Sep Single Rate Fixed 24m v18',
  gasRate: 8.61,
  electricityRate: 25.18,
  /** Gas and electricity standing charges together, £ a year. */
  standingChargesPerYear: 172,
} as const;

export type CapRates = { gas: number; electricity: number };

export const PRICE_CAP = {
  current: {
    label: 'Price cap, Oct–Dec 2026',
    gas: 7.97,
    electricity: 26.32,
  },
  forecast: {
    label: 'Forecast, Jan–Mar 2027',
    source: "Cornwall Insight's final forecast",
    gas: 10.9,
    electricity: 32.5,
  },
} as const;

/**
 * Heat the flat loses per degree of difference between inside and outside,
 * in watts. Fitted to 2025's hourly London weather so the default timer at 19°C
 * costs about 9p an hour in January and about £150 a year, as the plan estimates.
 * It's a property of the flat, so it stays put when the thermostat changes.
 */
export const HEAT_LOSS_W_PER_K = 68;

/** Degrees of warmth the flat gets for free from neighbours, people and appliances. */
export const FREE_GAIN_K = 1;

/** Typical monthly mean temperatures in London, used when the weather can't be fetched. */
export const LONDON_MONTHLY_MEAN = [5.2, 5.5, 7.6, 10, 13.3, 16.4, 18.7, 18.4, 15.6, 12.2, 8.4, 5.8];

export const LONDON = { latitude: 51.5085, longitude: -0.1257 };

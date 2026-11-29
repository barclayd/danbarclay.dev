import { LONDON, LONDON_MONTHLY_MEAN } from './plan';
import { HOUR, londonParts, MINUTE } from './time';

export type Weather = {
  fetchedAt: number;
  /** Outside temperature right now, °C. */
  current: number | null;
  /** Hour start (ms) => °C */
  hourly: Map<number, number>;
};

type Cached = { fetchedAt: number; current: number | null; times: number[]; temps: number[] };

const CACHE_KEY = 'heat:weather:v1';
export const WEATHER_TTL = 30 * MINUTE;

const URL_BASE = 'https://api.open-meteo.com/v1/forecast';

function fromCached(c: Cached): Weather {
  const hourly = new Map<number, number>();
  c.times.forEach((t, i) => {
    const temp = c.temps[i];
    if (typeof temp === 'number') hourly.set(t * 1000, temp);
  });
  return { fetchedAt: c.fetchedAt, current: c.current, hourly };
}

export function loadCachedWeather(): Weather | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? fromCached(JSON.parse(raw) as Cached) : null;
  } catch {
    return null;
  }
}

/** Hourly London temperatures for the last 32 days and the next 2, plus now. */
export async function fetchWeather(signal?: AbortSignal): Promise<Weather> {
  const params = new URLSearchParams({
    latitude: String(LONDON.latitude),
    longitude: String(LONDON.longitude),
    hourly: 'temperature_2m',
    current: 'temperature_2m',
    past_days: '32',
    forecast_days: '2',
    timezone: 'GMT',
    timeformat: 'unixtime',
  });
  const res = await fetch(`${URL_BASE}?${params}`, { signal });
  if (!res.ok) throw new Error(`Open-Meteo returned ${res.status}`);
  const body = (await res.json()) as {
    current?: { temperature_2m?: number };
    hourly: { time: number[]; temperature_2m: (number | null)[] };
  };
  const cached: Cached = {
    fetchedAt: Date.now(),
    current: body.current?.temperature_2m ?? null,
    times: body.hourly.time,
    temps: body.hourly.temperature_2m as number[],
  };
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cached));
  } catch {
    // Not cached; it'll be fetched again next visit.
  }
  return fromCached(cached);
}

/** A typical London temperature for this hour: the monthly mean, warmest mid-afternoon. */
export function typicalTemp(ms: number): number {
  const p = londonParts(ms);
  const mean = LONDON_MONTHLY_MEAN[p.m - 1];
  return mean + 3 * Math.sin((2 * Math.PI * (p.hour - 9)) / 24);
}

export function tempAt(weather: Weather | null, ms: number): number {
  const hourStart = Math.floor(ms / HOUR) * HOUR;
  return weather?.hourly.get(hourStart) ?? typicalTemp(hourStart);
}

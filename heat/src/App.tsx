import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { InfoSheet } from './components/InfoSheet';
import { Dial } from './components/Dial';
import { Odometer } from './components/Odometer';
import { SettingsSheet } from './components/SettingsSheet';
import { spendPence } from './lib/cost';
import { formatPounds, formatTemp } from './lib/format';
import { heatingIntervals, statusAt, type Status } from './lib/schedule';
import {
  cancelBoost,
  isAway,
  loadOverrides,
  loadSettings,
  saveOverrides,
  saveSettings,
  setAway,
  startBoost,
  type Overrides,
  type Settings,
} from './lib/settings';
import { endOfDay, formatClock, formatDay, startOfDay, startOfMonth, startOfWeek } from './lib/time';
import { fetchWeather, loadCachedWeather, tempAt, WEATHER_TTL, type Weather } from './lib/weather';

type State = { settings: Settings; overrides: Overrides; now: number };
type Palette = 'on' | 'off';

const paletteOf = (status: Status): Palette => (status.kind === 'on' ? 'on' : 'off');

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function App() {
  const [state, setState] = useState<State>(() => {
    const now = Date.now();
    return { settings: loadSettings(), overrides: loadOverrides(now), now };
  });
  const [weather, setWeather] = useState<Weather | null>(loadCachedWeather);
  const [sheet, setSheet] = useState<'info' | 'settings' | null>(null);
  const dialRef = useRef<HTMLDivElement>(null);

  const { settings, overrides, now } = state;
  const status = statusAt(settings, overrides, now);
  const palette = paletteOf(status);

  // Every change goes through here. When the heating flips between on and off,
  // the new colour floods out from the screen; otherwise the update is instant.
  const stateRef = useRef(state);
  stateRef.current = state;
  const update = useCallback((patch: Partial<State>) => {
    const prev = stateRef.current;
    const next = { ...prev, ...patch };
    const before = statusAt(prev.settings, prev.overrides, prev.now);
    const after = statusAt(next.settings, next.overrides, next.now);
    const commit = () => setState(next);

    if (before.kind === after.kind || !document.startViewTransition || reducedMotion()) {
      commit();
      return;
    }
    const flood = paletteOf(before) !== paletteOf(after);
    const root = document.documentElement;
    if (flood) root.dataset.flood = '';
    const transition = document.startViewTransition(() => flushSync(commit));
    transition.finished.finally(() => delete root.dataset.flood);
  }, []);

  // Tick every second, and straight away when the tab comes back.
  useEffect(() => {
    const tick = () => update({ now: Date.now() });
    const id = window.setInterval(tick, 1000);
    const onVisible = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [update]);

  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveOverrides(overrides), [overrides]);

  // Weather: use the cache, refresh when it's older than half an hour.
  const stale = !weather || now - weather.fetchedAt > WEATHER_TTL;
  useEffect(() => {
    if (!stale || document.visibilityState !== 'visible') return;
    const controller = new AbortController();
    fetchWeather(controller.signal)
      .then(setWeather)
      .catch(() => {
        // Offline or Open-Meteo is down: keep the cache or fall back to typical London weather.
      });
    return () => controller.abort();
  }, [stale]);

  // Colour the screen and the glow before paint, so there's no flash.
  useLayoutEffect(() => {
    document.documentElement.dataset.state = palette;
  }, [palette]);

  const headline = describe(status, now);
  useEffect(() => {
    document.title = headline;
  }, [headline]);

  // The flood and the glow behind the thermostat start from the middle of its screen.
  useLayoutEffect(() => {
    const place = () => {
      const box = dialRef.current?.getBoundingClientRect();
      if (!box) return;
      const root = document.documentElement;
      root.style.setProperty('--dial-x', `${box.left + box.width / 2}px`);
      root.style.setProperty('--dial-y', `${box.top + box.height / 2}px`);
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [status.kind]);

  const temp = useCallback((ms: number) => tempAt(weather, ms), [weather]);
  const dayStart = startOfDay(now);
  const dayEnd = endOfDay(now);
  const weekStart = startOfWeek(now);
  const monthStart = startOfMonth(now);

  // Recompute spend once a minute: it barely moves second to second.
  const minute = Math.floor(now / 60_000);
  const spend = useMemo(() => {
    const at = minute * 60_000;
    const from = Math.min(weekStart, monthStart);
    const intervals = heatingIntervals(settings, overrides, from, dayEnd);
    return {
      today: spendPence(intervals, dayStart, at, settings, temp),
      likely: spendPence(intervals, dayStart, dayEnd, settings, temp),
      week: spendPence(intervals, weekStart, at, settings, temp),
      month: spendPence(intervals, monthStart, at, settings, temp),
      todayIntervals: intervals.filter((i) => i.end > dayStart),
    };
  }, [minute, settings, overrides, temp, dayStart, dayEnd, weekStart, monthStart]);

  const away = isAway(overrides, now);
  const outside = weather?.current ?? null;

  return (
    <div className="app" data-kind={status.kind}>
      <header className="bar">
        <button type="button" className="icon-button" onClick={() => setSheet('info')} aria-label="About your tariff">
          <svg viewBox="0 0 24 24" aria-hidden>
            <circle cx="12" cy="12" r="9.25" />
            <path d="M12 11v6" />
            <circle className="dot" cx="12" cy="7.6" r="0.6" />
          </svg>
        </button>
        <button type="button" className="icon-button" onClick={() => setSheet('settings')} aria-label="Settings">
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M4 8h10M18 8h2M4 16h2M10 16h10" />
            <circle cx="16" cy="8" r="2" />
            <circle cx="8" cy="16" r="2" />
          </svg>
        </button>
      </header>

      <main className="main">
        <p className="sr-only" aria-live="polite">
          {headline}
        </p>
        <Dial ref={dialRef} dayStart={dayStart} dayEnd={dayEnd} intervals={spend.todayIntervals} now={now} outside={outside}>
          <Face key={status.kind} status={status} now={now} settings={settings} />
        </Dial>

        <div className="below" key={status.kind}>
          <dl className="stats">
            {status.kind === 'on' ? (
              <>
                <Stat label="Spent so far" value={spend.today} />
                <Stat label="Likely today" value={spend.likely} />
              </>
            ) : (
              <>
                <Stat label="Today" value={spend.today} />
                <Stat label="This week" value={spend.week} />
                <Stat label="This month" value={spend.month} />
              </>
            )}
          </dl>

          <div className="actions">
            {status.kind === 'on' && status.boost && (
              <button type="button" className="pill" onClick={() => update({ overrides: cancelBoost(overrides, Date.now()) })}>
                Cancel boost
              </button>
            )}
            {status.kind === 'off' && (
              <button type="button" className="pill" onClick={() => update({ overrides: startBoost(overrides, Date.now()), now: Date.now() })}>
                Boost for an hour
              </button>
            )}
            {status.kind === 'away' && (
              <button type="button" className="pill" onClick={() => update({ overrides: setAway(overrides, false, Date.now()), now: Date.now() })}>
                I'm home
              </button>
            )}
          </div>
        </div>
      </main>

      <InfoSheet open={sheet === 'info'} onClose={() => setSheet(null)} settings={settings} />
      <SettingsSheet
        open={sheet === 'settings'}
        onClose={() => setSheet(null)}
        settings={settings}
        onChange={(next) => update({ settings: next, now: Date.now() })}
        away={away}
        onAway={(value) => update({ overrides: setAway(overrides, value, Date.now()), now: Date.now() })}
      />
    </div>
  );
}

/** What the screen says: a small label, one big figure and a line under it. */
function Face({ status, now, settings }: { status: Status; now: number; settings: Settings }) {
  if (status.kind === 'on') {
    const day = formatDay(status.until, now);
    return (
      <>
        <p className="label">{status.boost ? 'Boosting' : 'Heating'}</p>
        <Degrees value={settings.thermostat} />
        <p className="sub">
          Off at {formatClock(status.until)}
          {day !== 'today' && ` ${day}`}
        </p>
      </>
    );
  }

  if (status.kind === 'away') {
    return (
      <>
        <p className="label">Heating off</p>
        <p className="numeral" data-len={4}>
          Away
        </p>
        <p className="sub">Timer paused</p>
      </>
    );
  }

  if (status.next === null) {
    return (
      <>
        <p className="label">Heating off</p>
        <p className="numeral" data-len={3}>
          Off
        </p>
        <p className="sub">Nothing on the timer</p>
      </>
    );
  }

  const clock = formatClock(status.next);
  return (
    <>
      <p className="label">Heating off</p>
      <p className="numeral" data-len={clock.length}>
        {clock}
      </p>
      <p className="sub">Comes on {formatDay(status.next, now)}</p>
    </>
  );
}

/** The thermostat setting the way the dial shows it: 19, or 19 with a small 5 for 19.5. */
function Degrees({ value }: { value: number }) {
  const whole = Math.trunc(value);
  return (
    <p className="numeral" data-len={String(whole).length}>
      <span aria-hidden>
        {whole}
        {value !== whole && <span className="half">5</span>}
      </span>
      <span className="sr-only">{formatTemp(value)}</span>
    </p>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        <Odometer value={formatPounds(value)} />
      </dd>
    </div>
  );
}

function describe(status: Status, now: number): string {
  if (status.kind === 'on') {
    const day = formatDay(status.until, now);
    return `Heating on until ${formatClock(status.until)}${day === 'today' ? '' : ` ${day}`}`;
  }
  if (status.kind === 'away') return 'Heating off, away';
  if (status.next === null) return 'Heating off';
  const day = formatDay(status.next, now);
  return `Heating off until ${formatClock(status.next)}${day === 'today' ? '' : ` ${day}`}`;
}

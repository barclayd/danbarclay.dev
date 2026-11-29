import { useId } from 'react';
import { formatTemp } from '../lib/format';
import { THERMOSTAT } from '../lib/plan';
import { DEFAULT_SETTINGS, MAX_SLOTS, type Settings, type Slot } from '../lib/settings';
import { parseClock } from '../lib/time';
import { Sheet } from './Sheet';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** A new hour-long slot, an hour after the day's last one ends. */
function nextSlot(slots: Slot[]): Slot {
  const last = slots[slots.length - 1];
  if (!last) return { on: '18:00', off: '22:00' };
  const on = Math.min((parseClock(last.off) ?? 0) + 60, 22 * 60);
  return { on: clock(on), off: clock(Math.min(on + 60, 23 * 60 + 59)) };
}

type Props = {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  onChange: (settings: Settings) => void;
  away: boolean;
  onAway: (away: boolean) => void;
};

export function SettingsSheet({ open, onClose, settings, onChange, away, onAway }: Props) {
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => onChange({ ...settings, [key]: value });

  const setDay = (day: number, slots: Slot[]) => {
    const schedule = settings.schedule.map((s, i) => (i === day ? slots : s));
    set('schedule', schedule);
  };

  const stepTemp = (delta: number) => set('thermostat', Math.min(25, Math.max(10, settings.thermostat + delta)));
  const chilly = settings.thermostat < THERMOSTAT.fallback;

  return (
    <Sheet open={open} onClose={onClose} title="Settings" className="sheet-settings">
      <section className="group">
        <div className="thermostat">
          <span>
            <span className="field-label" id="thermostat-label">
              Thermostat
            </span>
            {chilly && (
              <span className="field-hint" id="thermostat-hint">
                Cold at your desk? Turn it up to {formatTemp(THERMOSTAT.fallback)}
              </span>
            )}
          </span>
          <div
            className="stepper"
            role="group"
            aria-labelledby="thermostat-label"
            aria-describedby={chilly ? 'thermostat-hint' : undefined}
          >
            <button type="button" onClick={() => stepTemp(-0.5)} aria-label="Half a degree cooler" disabled={settings.thermostat <= 10}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M6 12h12" />
              </svg>
            </button>
            <output aria-live="polite">{formatTemp(settings.thermostat)}</output>
            <button type="button" onClick={() => stepTemp(0.5)} aria-label="Half a degree warmer" disabled={settings.thermostat >= 25}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M6 12h12M12 6v12" />
              </svg>
            </button>
          </div>
        </div>
        <Toggle
          label="Away mode"
          hint="Frost protection only, until you switch it off"
          checked={away}
          onChange={onAway}
        />
      </section>

      <section className="group">
        <h3>Timer</h3>
        <ol className="days">
          {settings.schedule.map((slots, day) => (
            <li key={DAYS[day]} className="day">
              <span className="day-name">{DAYS[day].slice(0, 3)}</span>
              <div className="day-slots">
                {slots.length === 0 && <span className="day-off">Off all day</span>}
                {slots.map((slot, i) => (
                  <div key={i} className="slot">
                    <input
                      type="time"
                      value={slot.on}
                      aria-label={`${DAYS[day]} slot ${i + 1} on`}
                      onChange={(e) => e.target.value && setDay(day, slots.map((s, j) => (j === i ? { ...s, on: e.target.value } : s)))}
                    />
                    <span className="slot-to" aria-hidden>
                      to
                    </span>
                    <input
                      type="time"
                      value={slot.off}
                      aria-label={`${DAYS[day]} slot ${i + 1} off`}
                      onChange={(e) => e.target.value && setDay(day, slots.map((s, j) => (j === i ? { ...s, off: e.target.value } : s)))}
                    />
                    <button
                      type="button"
                      className="slot-remove"
                      aria-label={`Remove ${DAYS[day]} ${slot.on} to ${slot.off}`}
                      onClick={() => setDay(day, slots.filter((_, j) => j !== i))}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden>
                        <path d="M7 7l10 10M17 7L7 17" />
                      </svg>
                    </button>
                  </div>
                ))}
                {slots.length < MAX_SLOTS && (
                  <button
                    type="button"
                    className="slot-add"
                    onClick={() => setDay(day, [...slots, nextSlot(slots)])}
                  >
                    Add a time
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="group">
        <h3>Gas and boiler</h3>
        <NumberField label="Gas unit rate" unit="p a kWh" value={settings.gasRate} step={0.01} min={1} max={50} onChange={(v) => set('gasRate', v)} />
        <NumberField label="Boiler efficiency" unit="%" value={settings.efficiency} step={1} min={50} max={100} onChange={(v) => set('efficiency', v)} />
        <Toggle label="Include hot water" checked={settings.includeHotWater} onChange={(v) => set('includeHotWater', v)} />
        {settings.includeHotWater && (
          <NumberField label="Hot water" unit="kWh a day" value={settings.hotWater} step={0.5} min={0} max={30} onChange={(v) => set('hotWater', v)} />
        )}
        <Toggle
          label="Include the standing charge"
          hint="18p a day is an estimate. Check the Fuse app for yours."
          checked={settings.includeStanding}
          onChange={(v) => set('includeStanding', v)}
        />
        {settings.includeStanding && (
          <NumberField
            label="Standing charge"
            unit="p a day"
            value={settings.standingCharge}
            step={0.01}
            min={0}
            max={100}
            onChange={(v) => set('standingCharge', v)}
          />
        )}
      </section>

      <footer className="settings-foot">
        <span>Saved on this device</span>
        <button type="button" className="link-button" onClick={() => onChange(DEFAULT_SETTINGS)}>
          Reset to the plan
        </button>
      </footer>
    </Sheet>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <label className="toggle" htmlFor={id}>
      <span className="toggle-text">
        <span className="field-label">{label}</span>
        {hint && <span className="field-hint">{hint}</span>}
      </span>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

function NumberField({
  label,
  unit,
  value,
  step,
  min,
  max,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  step: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="number">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <span className="number-input">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          defaultValue={value}
          key={value}
          step={step}
          min={min}
          max={max}
          onBlur={(e) => {
            const n = Number(e.target.value);
            if (e.target.value !== '' && Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
            else e.target.value = String(value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
        />
        <span className="number-unit">{unit}</span>
      </span>
    </div>
  );
}

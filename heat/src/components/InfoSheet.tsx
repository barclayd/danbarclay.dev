import { compareTo } from '../lib/format';
import { PRICE_CAP, TARIFF } from '../lib/plan';
import type { Settings } from '../lib/settings';
import { Sheet } from './Sheet';

type Row = { label: string; pence: number; yours?: boolean };

function RateBars({ title, rows }: { title: string; rows: Row[] }) {
  const max = Math.max(...rows.map((r) => r.pence));
  return (
    <div className="rates">
      <h3>{title}</h3>
      <dl>
        {rows.map((r) => (
          <div key={r.label} className={`rate${r.yours ? ' is-yours' : ''}`}>
            <dt>{r.label}</dt>
            <dd>
              <span className="rate-bar" style={{ '--w': r.pence / max } as React.CSSProperties} />
              <span className="rate-value">{r.pence.toFixed(2).replace(/0$/, '')}p</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function InfoSheet({ open, onClose, settings }: { open: boolean; onClose: () => void; settings: Settings }) {
  const gas = settings.gasRate;
  const elec = TARIFF.electricityRate;
  const { current, forecast } = PRICE_CAP;
  const heatFromGas = gas / (settings.efficiency / 100);
  const ratio = elec / heatFromGas;

  return (
    <Sheet open={open} onClose={onClose} title="Your tariff" className="sheet-info">
      <p className="lede">
        {TARIFF.supplier}, {TARIFF.name}. The rates are fixed for two years.
      </p>

      <RateBars
        title="Gas, per kWh"
        rows={[
          { label: 'Your rate', pence: gas, yours: true },
          { label: current.label, pence: current.gas },
          { label: forecast.label, pence: forecast.gas },
        ]}
      />
      <p className="note">
        {capitalise(compareTo(gas, current.gas))} the cap now, and {compareTo(gas, forecast.gas)} what January is forecast to bring.
      </p>

      <RateBars
        title="Electricity, per kWh"
        rows={[
          { label: 'Your rate', pence: elec, yours: true },
          { label: current.label, pence: current.electricity },
          { label: forecast.label, pence: forecast.electricity },
        ]}
      />
      <p className="note">
        {capitalise(compareTo(elec, current.electricity))} the cap now, and {compareTo(elec, forecast.electricity)} the January forecast.
      </p>

      <div className="facts">
        <p>
          <strong>Standing charges</strong> are much lower than the cap: about £{TARIFF.standingChargesPerYear} a year for both
          fuels, which suits a low-use flat.
        </p>
        <p>
          <strong>Heat from the boiler</strong> costs about {heatFromGas.toFixed(1)}p a kWh. A plug-in heater costs {elec}p, about{' '}
          {ratio.toFixed(1)} times as much, so the radiators always win.
        </p>
      </div>

      <h3>How the estimates work</h3>
      <ul className="how">
        <li>Each hour on your timer is priced by how cold it was outside that hour, using Open-Meteo.</li>
        <li>The flat's heat loss is fitted to the plan's estimates: about 9p an hour in January and £150 a year, at 19°C.</li>
        <li>
          {settings.includeHotWater ? `Hot water (${settings.hotWater} kWh of gas a day)` : 'Hot water is left out'}
          {settings.includeStanding ? ` and the gas standing charge (${settings.standingCharge}p a day) are` : ''}
          {settings.includeHotWater || settings.includeStanding ? ' added through the day.' : '.'}
        </li>
        <li>Your current settings are used for the whole month. Treat the figures as a guide until the smart meter works.</li>
      </ul>

      <p className="sources">
        Cap from <a href="https://www.ofgem.gov.uk/energy-price-cap">Ofgem</a>. January forecast from {forecast.source}, not yet
        confirmed by Ofgem. Weather from <a href="https://open-meteo.com">Open-Meteo</a>.
      </p>
    </Sheet>
  );
}

function capitalise(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

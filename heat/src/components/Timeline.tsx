import type { Interval } from '../lib/schedule';
import { formatClock } from '../lib/time';

const MARKS = [0, 6, 12, 18, 24];

/** Today, midnight to midnight, with the heating windows filled in and a marker for now. */
export function Timeline({ dayStart, dayEnd, intervals, now }: { dayStart: number; dayEnd: number; intervals: Interval[]; now: number }) {
  const span = dayEnd - dayStart;
  const at = (ms: number) => `${(((ms - dayStart) / span) * 100).toFixed(3)}%`;
  const label = intervals.map((i) => `${formatClock(i.start)} to ${i.end >= dayEnd ? 'midnight' : formatClock(i.end)}`).join(', ');

  return (
    <figure className="timeline" role="img" aria-label={intervals.length ? `Heating today: ${label}` : 'No heating today'}>
      <div className="timeline-bar">
        {intervals.map((i) => (
          <span
            key={i.start}
            className={`timeline-slot${i.start <= now && now < i.end ? ' is-now' : ''}`}
            style={{ left: at(i.start), width: `${(((i.end - i.start) / span) * 100).toFixed(3)}%` }}
          />
        ))}
        <span className="timeline-now" style={{ left: at(now) }} />
      </div>
      <div className="timeline-marks" aria-hidden>
        {MARKS.map((h) => (
          <span key={h} style={{ left: `${(h / 24) * 100}%` }}>
            {String(h % 24).padStart(2, '0')}
          </span>
        ))}
      </div>
    </figure>
  );
}

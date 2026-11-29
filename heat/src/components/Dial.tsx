import { forwardRef, type CSSProperties, type ReactNode } from 'react';
import { formatTemp } from '../lib/format';
import type { Interval } from '../lib/schedule';
import { formatClock } from '../lib/time';

/** One tick every ten minutes. */
const TICKS = 144;
/** Today runs 300° round the screen, leaving a gap at the bottom like a real dial. */
const SWEEP = 300;
const START = -SWEEP / 2;
const TICK_OUTER = 95;
const TICK_INNER = 83;
/** The time sits on the tick ring, a little behind the marker. */
const LABEL_RADIUS = 89;
const LABEL_OFFSET = 15;
/** Ticks this close to the time are hidden so it reads cleanly. */
const LABEL_CLEARANCE = 10.5;

type Props = {
  dayStart: number;
  dayEnd: number;
  intervals: Interval[];
  now: number;
  outside: number | null;
  children: ReactNode;
};

/**
 * The thermostat: a steel ring, a black bezel and a screen that glows orange
 * when the heating's on and blue when it's off. The ticks round the screen are
 * today, midnight to midnight, with the heating times lit and a marker for now.
 */
export const Dial = forwardRef<HTMLDivElement, Props>(function Dial(
  { dayStart, dayEnd, intervals, now, outside, children },
  ref,
) {
  const span = dayEnd - dayStart;
  const angleAt = (ms: number) => START + Math.min(1, Math.max(0, (ms - dayStart) / span)) * SWEEP;
  const heatingAt = (ms: number) => intervals.some((i) => i.start <= ms && ms < i.end);

  const nowAngle = angleAt(now);
  const labelAngle = nowAngle - LABEL_OFFSET;
  const rad = (labelAngle * Math.PI) / 180;
  const labelX = 100 + LABEL_RADIUS * Math.sin(rad);
  const labelY = 100 - LABEL_RADIUS * Math.cos(rad);

  const windows = intervals.map(
    (i) => `${formatClock(Math.max(i.start, dayStart))} to ${i.end >= dayEnd ? 'midnight' : formatClock(i.end)}`,
  );

  return (
    <div className="device">
      <div className="bezel">
        {outside !== null && <span className="bezel-mark">{formatTemp(Math.round(outside))} outside</span>}
        <div ref={ref} className="disc">
          <svg
            className="ticks"
            viewBox="0 0 200 200"
            role="img"
            aria-label={windows.length ? `Heating today: ${windows.join(', ')}` : 'No heating today'}
          >
            {Array.from({ length: TICKS }, (_, i) => {
              const f = (i + 0.5) / TICKS;
              const angle = START + f * SWEEP;
              const hidden = Math.abs(angle - labelAngle) < LABEL_CLEARANCE;
              const lit = heatingAt(dayStart + f * span);
              return (
                <line
                  key={i}
                  className={`tick${lit ? ' is-lit' : ''}${hidden ? ' is-hidden' : ''}`}
                  x1="100"
                  y1={100 - TICK_OUTER}
                  x2="100"
                  y2={100 - TICK_INNER}
                  transform={`rotate(${angle.toFixed(2)} 100 100)`}
                  style={{ '--i': i } as CSSProperties}
                />
              );
            })}
            <line
              className="now-mark"
              x1="100"
              y1="2.5"
              x2="100"
              y2="22"
              style={{ '--a': `${nowAngle.toFixed(3)}deg` } as CSSProperties}
            />
            <text className="now-label" x={labelX.toFixed(2)} y={labelY.toFixed(2)} textAnchor="middle" dominantBaseline="central">
              {formatClock(now)}
            </text>
          </svg>
          <div className="disc-face">{children}</div>
        </div>
      </div>
    </div>
  );
});

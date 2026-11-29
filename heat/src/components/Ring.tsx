import { forwardRef, type ReactNode } from 'react';

const R = 46;

/**
 * A dial whose arc shows how far through the current stretch you are. Starts at
 * twelve o'clock and draws in from empty when it first appears.
 */
export const Ring = forwardRef<HTMLDivElement, { progress: number | null; children: ReactNode }>(function Ring(
  { progress, children },
  ref,
) {
  const p = progress === null ? 0 : Math.min(1, Math.max(0, progress));
  return (
    <div className="ring" ref={ref} style={{ '--p': p } as React.CSSProperties}>
      <svg viewBox="0 0 100 100" aria-hidden className="ring-svg">
        <circle className="ring-track" cx="50" cy="50" r={R} pathLength={1} />
        {progress !== null && (
          <>
            <circle className="ring-arc" cx="50" cy="50" r={R} pathLength={1} />
            <g className="ring-head">
              <circle cx="50" cy={50 - R} r="2.2" />
            </g>
          </>
        )}
      </svg>
      <div className="ring-face">{children}</div>
    </div>
  );
});

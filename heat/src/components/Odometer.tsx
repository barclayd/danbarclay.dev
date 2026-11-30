const DIGITS = '0123456789'.split('');

/**
 * Rolls each digit into place like a mechanical counter. Digits are keyed from
 * the right so pennies roll without disturbing the pounds. New digits start at 0
 * (via @starting-style) so the first paint rolls up to the real figure.
 */
export function Odometer({ value, className }: { value: string; className?: string }) {
  const chars = value.split('');
  return (
    <span className={`odometer ${className ?? ''}`} aria-label={value} role="img">
      {chars.map((char, i) => {
        const key = chars.length - i;
        const digit = DIGITS.indexOf(char);
        if (digit === -1) {
          return (
            <span key={`s${key}`} className="odometer-sym" aria-hidden>
              {char}
            </span>
          );
        }
        return (
          <span key={`d${key}`} className="odometer-slot" aria-hidden>
            <span className="odometer-reel" style={{ '--digit': digit } as React.CSSProperties}>
              {DIGITS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

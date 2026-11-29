export function formatPounds(pence: number): string {
  return `£${(Math.max(0, pence) / 100).toFixed(2)}`;
}

export function formatTemp(celsius: number): string {
  return `${Number.isInteger(celsius) ? celsius : celsius.toFixed(1)}°`;
}

export function percentDiff(yours: number, other: number): number {
  return Math.round(((yours - other) / other) * 100);
}

/** "8% above" / "21% below" / "the same as" */
export function compareTo(yours: number, other: number): string {
  const diff = percentDiff(yours, other);
  if (diff === 0) return 'the same as';
  return `${Math.abs(diff)}% ${diff > 0 ? 'above' : 'below'}`;
}

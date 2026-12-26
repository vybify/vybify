// Kept apart from github.ts, which carries all the star data and must stay out of the browser.
export function formatStars(n: number | null): string {
  if (n === null) return '—';
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export function formatDelta(n: number | null): string {
  if (n === null || n === 0) return '';
  const sign = n > 0 ? '+' : '';
  if (Math.abs(n) >= 1000) return `${sign}${(n / 1000).toFixed(1)}k`;
  return `${sign}${n}`;
}

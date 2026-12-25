import starsJson from '../data/github-stars.json';
import historyJson from '../data/github-history.json';

// Refreshed daily by .github/workflows/refresh-stars.yml.
type HistoryEntry = { date: string; stars: number };
const starData = starsJson as Record<string, { stars: number | null; fetchedAt: number }>;
const historyData = historyJson as Record<string, HistoryEntry[]>;

function compute7dDelta(history: HistoryEntry[] | undefined, currentStars: number | null): number | null {
  if (currentStars === null || !history || history.length === 0) return null;
  const target = new Date(Date.parse(history[history.length - 1].date) - 7 * 86400000).toISOString().slice(0, 10);
  // Pick the oldest entry on or after the target date — that approximates "7 days ago"
  const reference = history.find((e) => e.date >= target) ?? history[0];
  if (!reference) return null;
  return currentStars - reference.stars;
}

export type StarSnapshot = {
  stars: number | null;
  delta7d: number | null;
};

export async function getStarSnapshot(repo: string | undefined): Promise<StarSnapshot> {
  const stars = (repo && starData[repo]?.stars) ?? null;
  if (!repo || stars === null) return { stars: null, delta7d: null };
  return { stars: Number(stars), delta7d: compute7dDelta(historyData[repo], Number(stars)) };
}

export async function withStars<T extends { data: { github?: string } }>(
  entries: T[],
): Promise<Array<T & StarSnapshot>> {
  return Promise.all(
    entries.map(async (entry) => ({ ...entry, ...(await getStarSnapshot(entry.data.github)) })),
  );
}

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

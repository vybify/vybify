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

export type RepoGrowth = { repo: string; stars: number; gained: number };

/**
 * Stars each repo gained over the 7 days up to the latest count. Only repos counted
 * on both days are ranked, so every number covers the same week.
 */
export function weeklyGrowth(repos: Iterable<string>): { from: string; to: string; rows: RepoGrowth[] } {
  const to = Object.values(historyData).reduce((max, h) => {
    const day = h[h.length - 1]?.date ?? '';
    return day > max ? day : max;
  }, '');
  const from = to && new Date(Date.parse(to) - 7 * 86400000).toISOString().slice(0, 10);
  const rows: RepoGrowth[] = [];
  for (const repo of new Set(repos)) {
    const start = historyData[repo]?.find((e) => e.date === from);
    const end = historyData[repo]?.find((e) => e.date === to);
    if (start && end && end.stars > start.stars) rows.push({ repo, stars: end.stars, gained: end.stars - start.stars });
  }
  rows.sort((a, b) => b.gained - a.gained || a.repo.localeCompare(b.repo));
  return { from, to, rows };
}

export { formatDelta, formatStars } from './format';

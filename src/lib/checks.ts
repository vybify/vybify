import { type CollectionEntry, getCollection } from 'astro:content';
import data from '../data/checks.json';

// Written by .github/workflows/grow-catalog.yml, which rechecks every listing about once a week.
interface Check {
  on: string;
  ok: boolean;
  why?: 'not-scanned' | 'source-gone' | 'archived' | 'skill-gone' | 'scan' | 'link' | 'blocked';
  since?: string;
  commit?: string;
  scripts?: boolean;
  license?: string;
}

const checks = data as Record<string, Check>;
const DAY = 86_400_000;
/** Older than this, a pass no longer says much. */
const FRESH_DAYS = 30;
/** A site can be down for a day or two without being gone. */
const DOWN_DAYS = 6;

export const checkOf = (type: 'project' | 'skill', slug: string): Check | undefined => checks[`${type}:${slug}`];

/** The day it last passed, if that was recent enough to show a badge. */
export function checkedOn(type: 'project' | 'skill', slug: string): string | null {
  const c = checkOf(type, slug);
  return c?.ok && Date.now() - Date.parse(c.on) < FRESH_DAYS * DAY ? c.on : null;
}

/** The thing itself is no longer there. Its page stays, but we stop recommending it. */
export function isGone(type: 'project' | 'skill', slug: string): boolean {
  const c = checkOf(type, slug);
  if (!c || c.ok) return false;
  if (c.why === 'source-gone' || c.why === 'skill-gone') return true;
  return c.why === 'link' && Date.parse(c.on) - Date.parse(c.since ?? c.on) >= DOWN_DAYS * DAY;
}

/** Listings to show in lists, search and the agent connection. */
export async function available<T extends 'projects' | 'skills'>(name: T): Promise<CollectionEntry<T>[]> {
  const type = name === 'projects' ? 'project' : 'skill';
  return (await getCollection(name)).filter((e) => !isGone(type, e.id)) as CollectionEntry<T>[];
}

export const formatDay = (day: string) =>
  new Date(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

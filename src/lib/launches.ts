import type { SupabaseClient } from '@supabase/supabase-js';
import { type CatalogEntry, loadCatalog, SITE } from './catalog';
import shots from '../data/launch-shots.json';

/** A row of the public `launches` view: an approved submission. */
export interface Launch {
  id: string;
  slug: string;
  type: 'project' | 'skill';
  name: string;
  tagline: string;
  url: string;
  github: string | null;
  tags: string[];
  body: string | null;
  built_with: string[];
  kind: string | null;
  install: string | null;
  image_url: string | null;
  maker_name: string | null;
  published_at: string;
  /** When it passed its latest automatic review, or null if it didn't. */
  checked_at: string | null;
}

export const launchPath = (slug: string) => `/launches/${encodeURIComponent(slug)}`;

/**
 * Our own picture of the project, which its maker can't change. The maker's shows only
 * until we have tried: a site that blocks us doesn't get to keep one it could swap.
 */
export function launchImage(l: Pick<Launch, 'slug' | 'url' | 'image_url'>): string | null {
  const shot = (shots as Record<string, { url: string; v?: string }>)[l.slug];
  if (shot?.url !== l.url) return l.image_url;
  return shot.v ? `/shots/${l.slug}.jpg?v=${shot.v}` : null;
}

/** Some makers paste links into the name field. */
export const makerName = (name: string | null) => name?.replace(/\s*(https?:\/\/|www\.).*$/is, '').trim() || null;

/** Upvotes share one table, so launches get their own prefix there. */
export const launchVoteSlug = (id: string) => `launch:${id}`;

export async function listLaunches(supabase: SupabaseClient, limit = 60): Promise<Launch[]> {
  const { data, error } = await supabase
    .from('launches')
    .select('*')
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load launches: ${error.message}`);
  return (data as Launch[]).map((l) => ({ ...l, maker_name: makerName(l.maker_name) }));
}

export const RISING = { votedWithinDays: 14, postedWithinDays: 60 };

/**
 * Recent launches that people upvoted lately, most votes first and newer ones winning ties.
 * Both limits are short so a new maker can get in, and an old favourite can't stay for good.
 */
export async function listRising(supabase: SupabaseClient, launches: Launch[], limit = 3): Promise<Launch[]> {
  const since = (days: number) => Date.now() - days * 86_400_000;
  const { data, error } = await supabase
    .from('upvotes')
    .select('entry_slug')
    .like('entry_slug', 'launch:%')
    .gte('created_at', new Date(since(RISING.votedWithinDays)).toISOString())
    // Someone could write a vote directly with a date in the future, and it would never age out.
    .lte('created_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) throw new Error(`Could not load votes: ${error.message}`);
  const votes = new Map<string, number>();
  for (const { entry_slug } of data) votes.set(entry_slug, (votes.get(entry_slug) ?? 0) + 1);
  const count = (l: Launch) => votes.get(launchVoteSlug(l.id)) ?? 0;
  return launches
    .filter((l) => count(l) > 0 && Date.parse(l.published_at) >= since(RISING.postedWithinDays))
    .sort((a, b) => count(b) - count(a) || Date.parse(b.published_at) - Date.parse(a.published_at))
    .slice(0, limit);
}

/** Live posts are reviewed again every week. A posted skill gets no badge: that review doesn't scan its files. */
export function launchCheckedOn(l: Pick<Launch, 'checked_at' | 'type'>): string | null {
  return l.type === 'project' && l.checked_at && Date.now() - Date.parse(l.checked_at) < 30 * 86_400_000 ? l.checked_at.slice(0, 10) : null;
}

export function toCatalogEntry(l: Launch): CatalogEntry {
  return {
    id: `launch:${l.slug}`,
    type: l.type,
    slug: l.slug,
    name: l.name,
    tagline: l.tagline,
    author: l.maker_name,
    kind: l.kind,
    tags: l.tags,
    install: l.install,
    source_url: l.url,
    github: l.github,
    vybify_url: `${SITE}${launchPath(l.slug)}`,
    added_at: l.published_at.slice(0, 10),
    checked_on: launchCheckedOn(l),
  };
}

/** Everything an agent can search: the built-in directory plus approved launches. */
export async function loadFullCatalog(supabase: SupabaseClient): Promise<CatalogEntry[]> {
  const [entries, launches] = await Promise.all([
    loadCatalog(),
    // The built-in directory is still useful if the database is down.
    listLaunches(supabase, 1000).catch((err): Launch[] => {
      console.error(err);
      return [];
    }),
  ]);
  return [...launches.map(toCatalogEntry), ...entries];
}

/** Accept "mysite.com" as well as a full address. Returns null unless it is http(s). */
export function normalizeUrl(input: string): string | null {
  const text = input.trim();
  if (!text || /\s/.test(text)) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) && !/^[^/]+:\d+(\/|$)/.test(text) ? text : `https://${text}`);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    // Same host rule as the database.
    if (url.username || url.password || !/^[a-z0-9._-]+\.[a-z0-9-]+$/i.test(url.hostname)) return null;
    return url.href.length <= 2048 ? url.href : null;
  } catch {
    return null;
  }
}

/** Accept a GitHub address or owner/repo. Returns "owner/repo" or null. */
export function parseRepo(input: string): string | null {
  const text = input.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '');
  const [owner, repo] = text.split(/[/?#]/);
  const name = repo?.replace(/\.git$/, '');
  return owner && name && /^[\w-]{1,60}$/.test(owner) && /^[\w.-]{1,120}$/.test(name) ? `${owner}/${name}` : null;
}

/** Only allow paths on this site, so sign-in can't be used to send people elsewhere. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !/^\/(?![/\\])/.test(next) || /[\\\x00-\x1f]/.test(next)) return '/';
  return next;
}

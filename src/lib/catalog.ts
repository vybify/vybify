import { available, checkedOn } from './checks';

export const SITE = 'https://vybify.com';

export interface CatalogEntry {
  id: string;
  type: 'project' | 'skill';
  slug: string;
  name: string;
  tagline: string;
  author: string | null;
  kind: string | null;
  tags: string[];
  install: string | null;
  source_url: string;
  github: string | null;
  vybify_url: string;
  added_at: string;
  /** Day it last passed our checks (vybify.com/checked), or null for no badge. */
  checked_on: string | null;
}

/** Trailing slash matches how Cloudflare serves prerendered pages (no redirect). */
export const pageUrl = (path: string) =>
  `${SITE}/${path.split('/').map(encodeURIComponent).join('/')}/`;

let cached: Promise<CatalogEntry[]> | undefined;

/** Listings only change on deploy, so build the list once per Worker instance. */
export function loadCatalog(): Promise<CatalogEntry[]> {
  cached ??= buildCatalog().catch((err) => {
    cached = undefined;
    throw err;
  });
  return cached;
}

async function buildCatalog(): Promise<CatalogEntry[]> {
  const [projects, skills] = await Promise.all([available('projects'), available('skills')]);
  const entries: CatalogEntry[] = [
    ...projects.map((e) => ({
      id: `project:${e.id}`,
      type: 'project' as const,
      slug: e.id,
      name: e.data.name,
      tagline: e.data.tagline,
      author: e.data.author ?? null,
      kind: null,
      tags: e.data.tags,
      install: null,
      source_url: e.data.url,
      github: e.data.github ?? null,
      vybify_url: pageUrl(`projects/${e.id}`),
      added_at: e.data.addedAt,
      checked_on: checkedOn('project', e.id),
    })),
    ...skills.map((e) => ({
      id: `skill:${e.id}`,
      type: 'skill' as const,
      slug: e.id,
      name: e.data.name,
      tagline: e.data.tagline,
      author: e.data.author ?? null,
      kind: e.data.kind,
      tags: e.data.tags,
      install: e.data.install ?? null,
      source_url: e.data.url,
      github: e.data.github ?? null,
      vybify_url: pageUrl(`skills/${e.id}`),
      added_at: e.data.addedAt,
      checked_on: checkedOn('skill', e.id),
    })),
  ];
  return entries.sort((a, b) => a.id.localeCompare(b.id));
}

const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const fieldCache = new WeakMap<CatalogEntry, [string[], number][]>();

function searchFields(e: CatalogEntry): [string[], number][] {
  let fields = fieldCache.get(e);
  if (!fields) {
    fields = [
      [words(e.name), 5],
      [words(e.tags.join(' ')), 3],
      [words(e.author ?? ''), 2],
      [words(e.tagline), 1],
    ];
    fieldCache.set(e, fields);
  }
  return fields;
}

/** Whole-word matches beat prefix matches; name beats tags beats tagline. */
export function searchCatalog(
  entries: CatalogEntry[],
  query: string,
  type?: 'project' | 'skill',
  limit = 10,
): CatalogEntry[] {
  const terms = [...new Set(words(query))];
  return entries
    .filter((e) => !type || e.type === type)
    .map((e) => {
      let score = 0;
      for (const [list, weight] of searchFields(e)) {
        for (const term of terms) {
          if (list.includes(term)) score += weight * 2;
          else if (term.length > 2 && list.some((w) => w.startsWith(term))) score += weight;
        }
      }
      return { e, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.e.id.localeCompare(b.e.id))
    .slice(0, limit)
    .map((x) => x.e);
}

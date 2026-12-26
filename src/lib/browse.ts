import { available, checkedOn, formatDay } from './checks';
import { withStars } from './github';

export type BrowseType = 'all' | 'project' | 'skill';

/** One card. Short names because every listing is sent to the browser when someone searches. */
export interface BrowseItem {
  /** p-slug or s-slug */
  i: string;
  n: string;
  t: string;
  a: string;
  /** tags */
  g: string[];
  /** built with */
  w?: string[];
  /** label */
  b?: string;
  /** stars, and the change over 7 days */
  s: number | null;
  d: number;
  /** hot score */
  h: number;
  /** day added */
  on: string;
  /** featured */
  f?: 1;
  /** day checked, ready to show */
  c?: string;
  /** can be installed */
  x?: 1;
}

const kindBadge: Record<string, string | undefined> = {
  'mcp-server': 'MCP',
  'claude-code-skill': 'Skill',
  'cursor-rule': 'Cursor',
  'custom-gpt': 'GPT',
};

const tagBadges: [string[], string][] = [
  [['agent', 'autonomous'], 'Agent'],
  [['ide', 'editor', 'vscode', 'jetbrains'], 'IDE'],
  [['cli'], 'CLI'],
  [['framework', 'sdk', 'library'], 'Framework'],
  [['mcp'], 'MCP'],
  [['automation'], 'Automation'],
  [['browser'], 'Browser'],
];

/** Rewards quick growth for a listing's size, with a boost for the first month. */
function hotScore(stars: number | null, delta: number, addedAt: string): number {
  if (delta <= 0) return 0;
  const age = (Date.now() - Date.parse(addedAt)) / 86_400_000;
  return (delta / Math.log((stars ?? 0) + 2)) * (age <= 14 ? 2 : age <= 30 ? 1.5 : 1);
}

/** Most starred first. */
export async function browseItems(type: BrowseType): Promise<BrowseItem[]> {
  const projects = type === 'skill' ? [] : await withStars(await available('projects'));
  const skills = type === 'project' ? [] : await withStars(await available('skills'));
  const item = (kind: 'project' | 'skill', e: (typeof projects)[number] | (typeof skills)[number]): BrowseItem => {
    const tags = e.data.tags.map((t) => t.toLowerCase());
    const checked = checkedOn(kind, e.id);
    return {
      i: `${kind[0]}-${e.id}`,
      n: e.data.name,
      t: e.data.tagline,
      a: e.data.author ?? '',
      g: tags,
      ...('builtWith' in e.data && e.data.builtWith?.length ? { w: e.data.builtWith } : {}),
      b: 'kind' in e.data ? kindBadge[e.data.kind] : tagBadges.find(([keys]) => keys.some((k) => tags.includes(k)))?.[1],
      s: e.stars,
      d: e.delta7d ?? 0,
      h: Math.round(hotScore(e.stars, e.delta7d ?? 0, e.data.addedAt) * 100) / 100,
      on: e.data.addedAt,
      ...(e.data.featured ? { f: 1 as const } : {}),
      ...(checked ? { c: formatDay(checked) } : {}),
      ...('install' in e.data && e.data.install ? { x: 1 as const } : {}),
    };
  };
  return [...projects.map((e) => item('project', e)), ...skills.map((e) => item('skill', e))]
    .sort((a, b) => (b.s ?? -1) - (a.s ?? -1));
}

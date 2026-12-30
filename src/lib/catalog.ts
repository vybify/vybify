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

export interface BestList {
  slug: string;
  /** Finishes the sentence "Best skills for …". */
  need: string;
  description: string;
  intro: string;
  /** Skill file names, each with the reason it was picked. Only those with a badge are shown. */
  picks: [slug: string, why: string][];
}

/** The pages at /best/<slug>. Read a skill's instructions before adding it or writing its reason. */
export const BEST_LISTS: BestList[] = [
  {
    slug: 'testing',
    need: 'testing',
    description: 'Agent skills that make your AI agent write tests, run them, and show the result before it says the work is done.',
    intro: 'Agents are quick to say something works. These skills make yours write tests and show that they pass.',
    picks: [
      ['obra-superpowers-test-driven-development', 'The strictest of the set: the agent writes the test first and has to watch it fail before writing any code. Use it for new features and bug fixes.'],
      ['mattpocock-skills-tdd', 'Picked for test quality. It has the agent agree with you what to test before writing anything, and test what the code does, not how it is built.'],
      ['github-awesome-copilot-playwright-generate-test', 'For websites. The agent walks through your scenario in a real browser first, then writes a Playwright test and runs it until it passes. It needs the Playwright MCP server.'],
      ['wshobson-agents-python-testing-patterns', 'For Python. It is a guide to pytest, with fixtures, mocking and async tests.'],
      ['obra-superpowers-verification-before-completion', 'A safety net to add to any of the above: the agent may not claim something passes unless it has just run the command that proves it.'],
    ],
  },
  {
    slug: 'seo',
    need: 'SEO',
    description: 'Agent skills for finding and fixing what keeps a site out of search results.',
    intro: 'These help your agent find what keeps your site from showing up in search. None of them can promise a ranking.',
    picks: [
      ['coreyhaines31-marketingskills-seo-audit', 'Start here if you have a site already. It covers pages Google can’t crawl or index, then titles, headings and content, and puts the problems in order.'],
      ['addyosmani-web-quality-skills-seo', 'The more technical choice. It works from Lighthouse checks and Google’s guidelines, fixes the source, and runs the same checks again.'],
      ['coreyhaines31-marketingskills-programmatic-seo', 'For making many pages from a template and data. It asks about your product and audience first, and aims to avoid thin pages.'],
    ],
  },
  {
    slug: 'design',
    need: 'design',
    description: 'Agent skills that help your AI agent build interfaces that don’t all look the same.',
    intro: 'Ask an agent for a page and you often get the same layout as everyone else. These give it better habits.',
    picks: [
      ['anthropics-skills-frontend-design', 'For landing pages and anything that needs its own look. It pushes the agent to choose colors, type and layout to suit your subject.'],
      ['dammyjay93-interface-design-interface-design', 'For dashboards, admin panels and tools. Its author says it is not meant for landing pages, so it pairs well with the one above.'],
      ['vercel-labs-agent-skills-web-design-guidelines', 'For checking what is already built. It reviews your files against Vercel’s Web Interface Guidelines and lists each problem with its file and line.'],
    ],
  },
  {
    slug: 'writing',
    need: 'writing',
    description: 'Agent skills for documents, web page copy, editing and software documentation.',
    intro: 'Different writing needs different help, so each of these covers its own job.',
    picks: [
      ['anthropics-skills-doc-coauthoring', 'For proposals, specs and decision documents. It gathers your context, builds the draft section by section, then tests it on a reader who knows nothing about it.'],
      ['coreyhaines31-marketingskills-copywriting', 'For words that sell, such as a homepage or pricing page. It asks what the page is for and what you want visitors to do before it writes.'],
      ['coreyhaines31-marketingskills-copy-editing', 'For text you already have. It improves it in separate passes and tries to keep your voice.'],
      ['github-awesome-copilot-documentation-writer', 'For software docs. It follows the Diátaxis method, which treats tutorials, how-to guides, reference and explanation as different things.'],
    ],
  },
  {
    slug: 'code-review',
    need: 'code review',
    description: 'Agent skills for getting code reviewed, writing review comments and acting on feedback.',
    intro: 'These cover both sides of a review: finding problems, and handling what a reviewer says.',
    picks: [
      ['obra-superpowers-requesting-code-review', 'Has a second agent review the work with a clean view, without your session’s history. Use it after a big feature or before merging.'],
      ['obra-superpowers-receiving-code-review', 'For the other side. The agent checks that feedback is right before changing anything, and asks when it is unclear.'],
      ['wshobson-agents-code-review-excellence', 'A wider guide for reviewing pull requests, useful if you are setting standards for a team.'],
      ['juliusbrussee-caveman-caveman-review', 'For short comments: one line for each finding, with the place, the problem and the fix.'],
    ],
  },
];

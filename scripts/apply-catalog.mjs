// Saves the report from scripts/check-catalog.mjs. The report was made next to strangers'
// code, so nothing in it is trusted: anything out of shape stops the run before a file changes.
//
//   node scripts/apply-catalog.mjs report.json
import { existsSync, readdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { is, problemWith } from './catalog-rules.mjs';

const file = await readFile(process.argv[2], 'utf8');
if (file.length > 3_000_000) throw new Error('Report is too big');
const report = JSON.parse(file);

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const WHY = new Set(['not-scanned', 'source-gone', 'archived', 'skill-gone', 'scan', 'link', 'blocked']);
const need = (ok, what) => { if (!ok) throw new Error(`Report rejected: ${what}`); };
const plain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const onlyKeys = (value, keys) => plain(value) && Object.keys(value).every((k) => keys.includes(k));

need(onlyKeys(report, ['date', 'added', 'checks', 'passedOver']), 'shape');
need(is(report.date, DAY) && Math.abs(Date.now() - Date.parse(report.date)) < 3 * 86_400_000, 'date');
need(Array.isArray(report.added) && report.added.length <= 100, 'too many new skills');
need(plain(report.checks) && plain(report.passedOver), 'lists');

const exists = (type, slug) => ['md', 'mdx'].some((ext) => existsSync(`src/content/${type}s/${slug}.${ext}`));
const added = new Set();
for (const a of report.added) {
  need(plain(a) && problemWith(a) === null, `new skill: ${plain(a) && problemWith(a)}`);
  need(!added.has(a.slug) && !exists('skill', a.slug), `${a.slug} is taken`);
  need(report.checks[`skill:${a.slug}`]?.ok === true, `${a.slug} has no passing check`);
  added.add(a.slug);
}

const listed = (id) => {
  const [type, slug] = id.split(':');
  return (type === 'skill' && added.has(slug)) || exists(type, slug);
};
for (const [id, c] of Object.entries(report.checks)) {
  need(is(id, /^(skill|project):[\w.-]+$/) && listed(id), `unknown listing ${id.slice(0, 80)}`);
  need(onlyKeys(c, ['on', 'ok', 'why', 'commit', 'print', 'scripts', 'license']), `check of ${id}`);
  need(c.on === report.date && typeof c.ok === 'boolean' && (c.ok ? c.why === undefined : WHY.has(c.why)), `result of ${id}`);
  // A skill only passes on the strength of a scan.
  if (c.ok && id.startsWith('skill:')) need(c.commit && c.print && c.scripts !== undefined, `scan of ${id}`);
  need(c.commit === undefined || is(c.commit, /^[0-9a-f]{7,40}$/), `version of ${id}`);
  need(c.print === undefined || is(c.print, /^[0-9a-f]{16}$/), `fingerprint of ${id}`);
  need(c.scripts === undefined || typeof c.scripts === 'boolean', `scripts of ${id}`);
  need(c.license === undefined || is(c.license, /^[\w.+-]+$/, 60), `license of ${id}`);
}
// Things do disappear, but not a big part of the site in one day.
const all = readdirSync('src/content/skills').length + readdirSync('src/content/projects').length;
const gone = Object.values(report.checks).filter((c) => ['source-gone', 'skill-gone'].includes(c.why)).length;
need(gone <= all * 0.3, `${gone} listings gone at once`);
for (const [key, day] of Object.entries(report.passedOver)) need(is(key, /^[\w-]+\/[\w.-]+(\/[\w.-]+)?$/, 300) && is(day, DAY), 'passed-over list');

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));
const save = (path, data) => writeFile(path, `${JSON.stringify(data, null, 1)}\n`);
const sorted = (data) => Object.fromEntries(Object.entries(data).sort(([a], [b]) => (a < b ? -1 : 1)));

const stars = await readJson('src/data/github-stars.json');
let count = 0;
for (const a of report.added) {
  const path = `src/content/skills/${a.slug}.md`;
  const owner = a.repo.split('/')[0];
  const where = a.path ? `/tree/HEAD/${a.path.split('/').map(encodeURIComponent).join('/')}` : '';
  const entry = {
    name: a.skill.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      .replace(/\b(ai|api|aws|cli|css|gcp|html|ios|llm|mcp|pdf|pr|sdk|seo|sql|ui|url|ux)\b/gi, (w) => (w.toLowerCase() === 'ios' ? 'iOS' : w.toUpperCase())),
    tagline: a.tagline,
    url: `https://github.com/${a.repo}${where}`,
    github: a.repo,
    author: owner,
    tags: [...new Set(['claude-code', ...a.topics])].slice(0, 6),
    kind: 'claude-code-skill',
    install: `npx skills add ${a.repo} --skill ${a.skill}`,
    addedAt: report.date,
  };
  // JSON strings are valid YAML, so quotes and colons can't break out.
  await writeFile(path, `---\n${Object.entries(entry).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n')}\n---\n`, { flag: 'wx' });
  stars[a.repo] ??= { stars: a.stars, fetchedAt: Date.now() };
  count++;
}

const before = await readJson('src/data/checks.json');
for (const [id, c] of Object.entries(report.checks)) {
  // How long it has been failing: a site can be down for a day without being gone.
  if (!c.ok) c.since = before[id]?.why === c.why ? before[id].since : c.on;
}
await save('src/data/checks.json', sorted({ ...before, ...report.checks }));
await save('src/data/passed-over.json', sorted({ ...(await readJson('src/data/passed-over.json')), ...report.passedOver }));
if (count) await writeFile('src/data/github-stars.json', JSON.stringify(stars, null, 2));
console.log(`Added ${count} skills and saved ${Object.keys(report.checks).length} checks.`);

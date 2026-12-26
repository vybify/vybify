// Checks the listings we have and finds new skills to add. Changes nothing itself: it writes
// one JSON report, which scripts/apply-catalog.mjs validates and saves.
// This half reads strangers' code, so it must run without write access
// (see .github/workflows/grow-catalog.yml). Needs git and NVIDIA's skillspector.
//
//   GITHUB_TOKEN=... node scripts/check-catalog.mjs report.json
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { promisify } from 'node:util';
import yaml from 'js-yaml';
// The installer's own finder, so we scan the very folder that our install command would pick.
// It isn't a public part of the package, which is why package.json pins the exact version.
import { discoverSkills, filterSkills } from '../node_modules/skills/dist/_chunks/discovery.mjs';
import { problemWith } from './catalog-rules.mjs';

const run = promisify(execFile);
// The installer warns about every odd file it meets. That is noise here, and it repeats strangers' text.
console.warn = () => {};
const OUT = process.argv[2] ?? 'report.json';
const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) throw new Error('GITHUB_TOKEN is required');

const NEW_PER_RUN = Number(process.env.NEW_PER_RUN ?? 40);
const RECHECK_DAYS = Number(process.env.RECHECK_DAYS ?? 7);
const RETRY_DAYS = 30;
const MIN_STARS = 100;
const NEW_PER_REPO_PER_RUN = 3;
const MAX_PER_REPO = 12;
const REPOS_PER_RUN = 300;
const MAX_REPO_KB = 300_000;
const MAX_FILES = 100_000;
const MAX_FILES_BYTES = 1_500_000_000;
// NVIDIA's own scale: up to 20 of 100 is its "low" band.
const MAX_RISK = 20;
const AT_ONCE = 4;
const UNSUITABLE = /\b(porn\w*|nsfw|hentai|escorts?|casinos?|gambl\w*|betting|jailbreak\w*|malware|keylogger|ransomware|ddos|carding|account.?farming|captcha.?(solv|bypass)\w*)\b/i;
const STOP_AT = Date.now() + Number(process.env.MINUTES ?? 35) * 60_000;

const today = new Date().toISOString().slice(0, 10);
const daysSince = (day) => (Date.parse(today) - Date.parse(day)) / 86_400_000;
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

const checks = await readJson('src/data/checks.json');
const passedOver = await readJson('src/data/passed-over.json');
const listings = [...(await loadListings('skills')), ...(await loadListings('projects'))];
// Enough for everything to come round weekly, with room for days that fall short.
const RECHECKS_PER_RUN = Math.max(Number(process.env.RECHECKS_PER_RUN ?? 200), Math.ceil(listings.length / 4));
const slugs = new Set(listings.map((l) => l.id));
const report = { date: today, added: [], checks: {}, passedOver: {} };

// Copies of a skill we already list are common, so compare contents.
const fingerprints = new Set(Object.values(checks).map((c) => c.print).filter(Boolean));

// A site that didn't load is tried again every day, so one bad day never counts as gone.
const due = listings
  .filter((l) => !checks[l.id] || daysSince(checks[l.id].on) >= (checks[l.id].why === 'link' ? 1 : RECHECK_DAYS))
  .sort((a, b) => (checks[a.id]?.on ?? '').localeCompare(checks[b.id]?.on ?? ''))
  .slice(0, RECHECKS_PER_RUN);
// Trouble finding new skills must not stop the rechecks.
const candidates = NEW_PER_RUN ? await findCandidates().catch((err) => (console.log(`::warning::No new skills today: ${err.message}`), [])) : [];
// By repo, so one odd repo can't look like a broken scanner.
const scanned = new Set();
const unscannable = new Set();

const repoInfo = await lookUpRepos([...new Set([...due.filter((l) => l.type === 'skill').map((l) => l.github), ...candidates.map((c) => c.repo)].filter(Boolean))]);

await each(due.filter((l) => l.type === 'project'), checkProject);

// One download per repo, however many of its skills we look at.
const jobs = new Map();
for (const l of due.filter((l) => l.type === 'skill')) {
  // Some listings are a whole collection or a server, which this scan doesn't cover.
  if (l.github && l.skill) job(l.github).recheck.push(l);
  else report.checks[l.id] = { on: today, ok: false, why: 'not-scanned' };
}
for (const c of candidates) job(c.repo).fresh.push(c);
const order = [...jobs.values()].sort((a, b) => b.recheck.length - a.recheck.length);
await each(order, checkRepo);

if (scanned.size >= 10 && unscannable.size > scanned.size / 2) throw new Error(`The scanner failed on ${unscannable.size} of ${scanned.size} repos`);
await writeFile(OUT, JSON.stringify(report));
const passed = Object.values(report.checks).filter((c) => c.ok).length;
console.log(`Checked ${Object.keys(report.checks).length} listings, ${passed} passed. Found ${report.added.length} new skills, passed over ${Object.keys(report.passedOver).length}.`);
process.exit(0);

function job(repo) {
  if (!jobs.has(repo)) jobs.set(repo, { repo, recheck: [], fresh: [] });
  return jobs.get(repo);
}

async function each(items, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (queue.length && Date.now() < STOP_AT) {
      const item = queue.shift();
      await work(item).catch((err) => console.log(`${item.repo ?? item.id}: ${String(err).split('\n')[0]}`));
    }
  }));
}

async function loadListings(folder) {
  const type = folder.slice(0, -1);
  return Promise.all((await readdir(`src/content/${folder}`)).filter((f) => /\.mdx?$/.test(f)).map(async (file) => {
    const data = frontmatter(await readFile(`src/content/${folder}/${file}`, 'utf8')) ?? {};
    const skill = data.install?.match(/--skill\s+([\w.-]+)/)?.[1] ?? data.url?.match(/^https:\/\/skills\.sh\/[^/]+\/[^/]+\/([\w.-]+)$/)?.[1];
    return { id: `${type}:${file.replace(/\.mdx?$/, '')}`, type, github: data.github, url: data.url, skill };
  }));
}

/** skills.sh publishes its list of pages for robots. We only take names from it: the facts come from GitHub. */
async function findCandidates() {
  const index = await (await get('https://www.skills.sh/sitemap.xml')).text();
  const maps = [...index.matchAll(/<loc>(https:\/\/www\.skills\.sh\/sitemap-skills-\d+\.xml)<\/loc>/g)].map((m) => m[1]);
  if (!maps.length) throw new Error('The skills.sh list has moved');
  const pages = await Promise.all(maps.map(async (url) => (await get(url)).text()));
  const listed = new Set(listings.map((l) => `${l.github}/${l.skill}`.toLowerCase()));
  const perRepo = new Map();
  for (const l of listings) if (l.type === 'skill') perRepo.set(l.github?.toLowerCase(), (perRepo.get(l.github?.toLowerCase()) ?? 0) + 1);
  const found = [];
  const repos = new Set();
  for (const [, owner, name, skill] of pages.join('').matchAll(/<loc>https:\/\/www\.skills\.sh\/([\w-]+)\/([\w.-]+)\/([\w.-]+)<\/loc>/g)) {
    const repo = `${owner}/${name}`;
    const key = `${repo}/${skill}`.toLowerCase();
    const last = passedOver[key];
    if (repo.length > 150 || skill.length > 100 || listed.has(key) || (last && daysSince(last) < RETRY_DAYS)) continue;
    if ((perRepo.get(repo.toLowerCase()) ?? 0) >= MAX_PER_REPO) continue;
    const repoLast = passedOver[repo.toLowerCase()];
    if (repoLast && daysSince(repoLast) < RETRY_DAYS) continue;
    // The list starts with the most used skills. Repos that fall short are remembered, so each run gets further down it.
    if (!repos.has(repo) && repos.size >= REPOS_PER_RUN) continue;
    repos.add(repo);
    listed.add(key);
    found.push({ repo, skill, key });
  }
  return found;
}

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'vybify-catalog (+https://vybify.com/checked)' }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res;
}

async function lookUpRepos(repos) {
  const info = new Map();
  const valid = repos.filter((r) => /^[\w.-]+\/[\w.-]+$/.test(r));
  const batches = Array.from({ length: Math.ceil(valid.length / 50) }, (_, i) => valid.slice(i * 50, i * 50 + 50));
  // One at a time: GitHub refuses parallel lookups like these.
  for (const batch of batches) await lookUp(batch);
  return info;

  async function lookUp(batch) {
    const query = `{${batch.map((r, n) => {
      const [owner, name] = r.split('/');
      return `r${n}: repository(owner: "${owner}", name: "${name}") { nameWithOwner stargazerCount isFork isArchived diskUsage licenseInfo { spdxId } repositoryTopics(first: 5) { nodes { topic { name } } } }`;
    }).join('\n')}}`;
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${TOKEN}`, 'User-Agent': 'vybify-catalog' },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(60_000),
    });
    // A repo that is gone comes back as null next to the others. No data at all is an outage.
    const { data, errors = [] } = await res.json();
    if (!data) throw new Error(`GitHub lookup failed: ${res.status}`);
    batch.forEach((r, n) => {
      const gone = errors.some((e) => e.path?.[0] === `r${n}` && e.type === 'NOT_FOUND');
      if (data[`r${n}`] || gone) info.set(r, data[`r${n}`]);
    });
  }
}

async function checkProject(l) {
  let status = 0;
  let page = false;
  try {
    const res = await fetch(l.url, { redirect: 'follow', signal: AbortSignal.timeout(20_000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; vybify-catalog; +https://vybify.com/checked)' } });
    status = res.status;
    // Sent on to another site, or nothing there: it may be up, but it isn't the page we list.
    const site = (url) => new URL(url).hostname.split('.').slice(-2).join('.');
    page = res.ok && site(res.url) === site(l.url) && (await res.text()).trim().length > 200;
  } catch { /* counts as not loading */ }
  if (page) report.checks[l.id] = { on: today, ok: true };
  // Some sites turn robots away. Somebody is home, but we didn't see the page.
  else report.checks[l.id] = { on: today, ok: false, why: (status >= 200 && status < 300) || [401, 403, 429].includes(status) ? 'blocked' : 'link' };
}

async function checkRepo({ repo, recheck, fresh }) {
  if (!repoInfo.has(repo)) return;
  const info = repoInfo.get(repo);
  const fail = (why) => { for (const l of recheck) report.checks[l.id] = { on: today, ok: false, why }; };
  if (!info) {
    if (fresh.length) report.passedOver[repo.toLowerCase()] = today;
    return fail('source-gone');
  }
  if (info.isArchived) fail('archived');
  else if (info.diskUsage > MAX_REPO_KB) fail('not-scanned');
  // One project can be listed under many old account names. Only its current address counts.
  const suitable = info.nameWithOwner.toLowerCase() === repo.toLowerCase() && !info.isFork && !info.isArchived && info.stargazerCount >= MIN_STARS && info.diskUsage <= MAX_REPO_KB;
  if (fresh.length && !suitable) report.passedOver[repo.toLowerCase()] = today;
  const wanted = suitable && report.added.length < NEW_PER_RUN ? fresh : [];
  const checking = info.isArchived || info.diskUsage > MAX_REPO_KB ? [] : recheck;
  if (!checking.length && !wanted.length) return;

  const temp = await mkdtemp(join(tmpdir(), 'vybify-'));
  try {
    const dir = join(temp, 'repo');
    // Symlinks stay plain files, so nothing here can point outside its folder.
    const git = (...args) => run('git', ['-c', 'core.symlinks=false', ...args], {
      timeout: 120_000, maxBuffer: 100_000_000, env: { ...process.env, GITHUB_TOKEN: '', GIT_LFS_SKIP_SMUDGE: '1', GIT_TERMINAL_PROMPT: '0' },
    });
    await git('clone', '--quiet', '--depth', '1', '--no-checkout', '--separate-git-dir', join(temp, 'git'), `https://github.com/${repo}`, dir);
    // Look at the sizes before unpacking: a small download can hold enormous files.
    const files = (await git('-C', dir, 'ls-tree', '-r', '-l', '-z', 'HEAD')).stdout.split('\0').filter(Boolean).map((line) => {
      const [, mode, hash, size, path] = line.match(/^(\d+) \w+ (\w+) +(\d+|-)\t([\s\S]*)$/);
      return { path, hash, size: Number(size) || 0, linked: mode === '120000' || mode === '160000' };
    });
    if (files.some((f) => /(^|\/)skill\.md$/i.test(f.path) && f.size > 500_000) || files.length > MAX_FILES || files.reduce((sum, f) => sum + f.size, 0) > MAX_FILES_BYTES) {
      if (fresh.length) report.passedOver[repo.toLowerCase()] = today;
      for (const l of checking) report.checks[l.id] = { on: today, ok: false, why: 'not-scanned' };
      return;
    }
    await git('-C', dir, 'checkout', '--quiet', 'HEAD');
    const commit = (await git('-C', dir, 'rev-parse', '--short=10', 'HEAD')).stdout.trim();
    const skills = await discoverSkills(dir);
    // Every skill file there is, also where the installer wouldn't normally look.
    const everything = await Promise.all(files.filter((f) => !f.linked && /(^|\/)skill\.md$/i.test(f.path)).map(async (f) => {
      const path = f.path.split('/').slice(0, -1).join('/');
      const name = frontmatter(await readFile(join(dir, f.path), 'utf8').catch(() => ''))?.name;
      return { path, name: typeof name === 'string' ? name.trim() : '' };
    }));
    const contents = (path) => files.filter((f) => !path || f.path.startsWith(`${path}/`)).map((f) => `${f.hash} ${f.path.slice(path ? path.length + 1 : 0)}`).join('\n');

    /** The skill the installer would pick, or why we can't vouch for it. */
    const pick = async (name) => {
      const [skill, ...others] = filterSkills(skills, [name]);
      if (skill && !others.length) {
        const path = relative(dir, skill.path);
        // Part of it lives somewhere else, so a scan of this folder would miss that part.
        const own = files.filter((f) => !path || f.path.startsWith(`${path}/`));
        if (own.some((f) => f.linked)) return { why: 'not-scanned' };
        // On a Mac or Windows, Foo and foo are one folder, so files from one can replace the other's.
        const inside = files.filter((f) => !path || f.path.toLowerCase().startsWith(`${path.toLowerCase()}/`)).map((f) => f.path.toLowerCase());
        if (inside.length !== own.length || new Set(inside).size !== inside.length) return { why: 'not-scanned' };
        // Copies are common and fine. A different skill under the same name is not: people could get that one.
        if (filterSkills(everything, [name]).some((copy) => contents(copy.path) !== contents(path))) return { why: 'not-scanned' };
        for (const f of own.filter((f) => f.size > 100 && f.size < 250)) {
          if ((await readFile(join(dir, f.path), 'utf8')).startsWith('version https://git-lfs')) return { why: 'not-scanned' };
        }
        return { skill: { ...skill, folder: path } };
      }
      const traces = filterSkills(everything, [name]).length || files.some((f) => f.path.toLowerCase().split('/').includes(name.toLowerCase()));
      return { why: skill || traces ? 'not-scanned' : 'skill-gone' };
    };

    for (const l of checking) {
      if (Date.now() > STOP_AT) return;
      const { skill, why } = await pick(l.skill);
      report.checks[l.id] = (skill && (await scan(temp, skill, commit, info))) || { on: today, ok: false, why: why ?? 'not-scanned' };
    }

    let taken = 0;
    for (const c of wanted) {
      if (taken >= NEW_PER_REPO_PER_RUN || report.added.length >= NEW_PER_RUN || Date.now() > STOP_AT) return;
      const passOver = () => { report.passedOver[c.key] = today; };
      const { skill } = await pick(c.skill);
      const tagline = skill && toTagline(skill.description);
      if (!tagline || UNSUITABLE.test(`${c.key} ${skill.description}`)) { passOver(); continue; }
      const slug = slugify(`${repo.replace('/', '-')}-${c.skill}`);
      const entry = {
        slug, repo, skill: c.skill, path: skill.folder, tagline, stars: info.stargazerCount,
        topics: info.repositoryTopics.nodes.map((n) => slugify(n.topic.name)).filter(Boolean),
      };
      if (problemWith(entry) || slugs.has(`skill:${slug}`)) { passOver(); continue; }
      const result = await scan(temp, skill, commit, info);
      if (!result?.ok || fingerprints.has(result.print) || slugs.has(`skill:${slug}`)) { passOver(); continue; }
      if (report.added.length >= NEW_PER_RUN) return;
      fingerprints.add(result.print);
      slugs.add(`skill:${slug}`);
      report.added.push(entry);
      report.checks[`skill:${slug}`] = result;
      taken++;
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

/** Null means the scanner itself broke, which says nothing about the skill. */
async function scan(temp, skill, commit, info) {
  const out = join(temp, `scan-${Math.random().toString(36).slice(2)}.json`);
  scanned.add(temp);
  await run('skillspector', ['scan', skill.path, '--no-llm', '--format', 'json', '--output', out], {
    timeout: 90_000, maxBuffer: 50_000_000, env: { PATH: process.env.PATH, HOME: process.env.HOME },
  }).catch(() => {}); // It exits with an error whenever it finds a risk.
  const result = await readJson(out).catch(() => null);
  const score = result?.risk_assessment?.score;
  const scripts = result?.metadata?.has_executable_scripts;
  if (typeof score !== 'number' || typeof scripts !== 'boolean') { unscannable.add(temp); return null; }
  const body = skill.rawContent.replace(/^---[\s\S]*?\n---/, '').replace(/\s+/g, ' ').trim();
  const facts = {
    commit,
    print: createHash('sha256').update(body).digest('hex').slice(0, 16),
    scripts,
    ...(info.licenseInfo?.spdxId && info.licenseInfo.spdxId !== 'NOASSERTION' ? { license: info.licenseInfo.spdxId } : {}),
  };
  return score <= MAX_RISK ? { on: today, ok: true, ...facts } : { on: today, ok: false, why: 'scan', ...facts };
}

function frontmatter(text) {
  const block = text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/)?.[1];
  if (!block) return null;
  try {
    const data = yaml.load(block, { schema: yaml.CORE_SCHEMA });
    return data && typeof data === 'object' ? data : null;
  } catch {
    // Unquoted colons are common in skill files.
    const line = (key) => block.match(new RegExp(`^${key}:[ \\t]*(\\S.*)$`, 'm'))?.[1].trim().replace(/^(["'])(.*)\1$/, '$2');
    return { name: line('name'), description: line('description'), github: line('github'), url: line('url'), install: line('install') };
  }
}

/** The author's own description, cut at a sentence or a word. Null if it says too little. */
function toTagline(description) {
  if (typeof description !== 'string') return null;
  const text = description.normalize('NFKC').replace(/<[^>]*>/g, ' ').replace(/[\p{C}`*_#<>[\]\\]/gu, ' ').replace(/\s+/g, ' ').trim();
  const latin = text.replace(/[^\x20-\x7e]/g, '').length;
  if (text.length < 30 || latin < text.length * 0.9) return null;
  const sentence = text.match(/^.{30,159}?[.!?](?=\s|$)/)?.[0];
  if (sentence) return sentence;
  if (text.length <= 159) return `${text.replace(/[,;:\s-]+$/, '')}.`;
  return `${text.slice(0, 158).replace(/\s+\S*$/, '').replace(/[,;:.\s-]+$/, '')}…`;
}

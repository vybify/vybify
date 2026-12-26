// Picks a pull request the review agent has marked ready, for
// .github/workflows/publish-reviewed.yml. Jake's rule (Dec 26, 2026): reviewed work may publish
// by itself, but sign-in, the database, payments and the submission checks go to him.
// So this lists what may publish. Anything else, including code we haven't thought of, waits.
import { execFileSync } from 'node:child_process';
import { appendFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const REPO = 'vybify/vybify';
const BRANCH = /^jake\/(build|search|scout)-[\w.-]+$/;

const OPEN = [
  /^src\/content\/(projects|skills)\/[\w.-]+\.md$/,
  /^src\/(components|layouts)\/[\w./-]+\.astro$/,
  /^src\/styles\/[\w.-]+\.css$/,
  /^src\/pages\/[\w./[\]-]+\.(astro|ts)$/,
  /^src\/lib\/(badge-colors|browse|catalog|format|github)\.ts$/,
  /^public\/[\w./-]+\.(png|jpg|jpeg|webp|svg|ico)$/,
];
const CLOSED = [
  /^src\/pages\/(admin|api|auth)\//,
  /^src\/pages\/(login|submit|my-submissions|ingest)\b/,
  /^public\/shots\//,
  /pay|checkout|billing|stripe|pricing|claim|sign-?in|session/i,
];
const IMAGE = /\.(png|jpe?g|webp|ico)$/;
// A file that touches accounts, data, keys or payments goes to Jake whichever line changed.
const SENSITIVE = /supabase|\/api\/(?!v1\/)|\/auth\/|\blocals\b|cookie|\benv\b|child_process|["']node:|\beval\b|new Function|stripe|paypal|checkout|type=["']?password|lib\/(review|link-preview)|<script[^>]*\bsrc\s*=\s*["'{`]?\s*(https?:)?\/\/|\bimport\s*\(\s*["'`]https?:/i;
// Listings and drawings are not code. Scripts or embeds in one would run for every visitor.
const ACTIVE = /<\s*(script|iframe|object|embed|form|meta|link|base)\b|<[^>]*\bon[a-z]+\s*=|javascript:|data:text/i;

/**
 * Why Jake has to look at this change, or null if it may publish.
 * Each file: { path, mode, before, after }, with null for a file that isn't there.
 */
export function reasonToHold(files) {
  if (!files.length || files.length > 100) return 'it changes an unusual number of files';
  for (const { path, mode, before, after } of files) {
    const content = path.startsWith('src/content/');
    if (!OPEN.some((p) => p.test(path)) || (!content && CLOSED.some((p) => p.test(path)))) return `it changes ${path}`;
    // Removing or renaming a page breaks links to it.
    if (after === null && /^src\/(content|pages)\//.test(path)) return `it removes or renames ${path}`;
    if (after !== null && mode !== '100644') return `${path} is not a normal file`;
    if (IMAGE.test(path)) continue;
    for (const text of [before, after]) {
      const hit = text?.match(content || path.endsWith('.svg') ? ACTIVE : SENSITIVE)?.[0];
      // Text that was already in a listing is not this change's doing.
      if (hit && !(content && text === before) && !(content && before?.includes(hit))) return `${path} involves "${hit}"`;
    }
  }
  return null;
}

/** The commit the latest review calls ready, or null. Any later line that starts with "Review" cancels it. */
export function readyCommit(body) {
  const last = (body ?? '').split(/\r?\n/).filter((l) => /^\W*review\b/i.test(l)).at(-1)?.trim();
  return last?.match(/^Review \d{4}-\d{2}-\d{2}: Ready at ([0-9a-f]{40})\.?$/)?.[1] ?? null;
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 50_000_000 });

/** Read from the approved commit itself, so nothing pushed meanwhile can slip in. */
export function changedFiles(sha, base = 'origin/main') {
  const start = git('merge-base', base, sha).trim();
  const show = (commit, path) => (IMAGE.test(path) ? '' : git('show', `${commit}:${path}`));
  const fields = git('diff', '--raw', '--no-renames', '--no-abbrev', '-z', start, sha).split('\0').filter(Boolean);
  const files = [];
  for (let i = 0; i < fields.length; i += 2) {
    const [, mode, , , status] = fields[i].split(' ');
    const path = fields[i + 1];
    files.push({ path, mode, before: status === 'A' ? null : show(start, path), after: status === 'D' ? null : show(sha, path) });
  }
  return files;
}

async function openPulls() {
  const all = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/repos/${REPO}/pulls?state=open&base=main&sort=created&direction=asc&per_page=100&page=${page}`, {
      headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) throw new Error(`Could not list pull requests: ${res.status}`);
    const batch = await res.json();
    all.push(...batch);
    if (batch.length < 100) return all;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ready = (await openPulls()).filter((p) => !p.draft && p.head.repo?.full_name === REPO && BRANCH.test(p.head.ref) && readyCommit(p.body) === p.head.sha);
  // Take turns, so one that keeps failing can't block the rest.
  const next = ready[Number(process.env.GITHUB_RUN_NUMBER ?? 0) % ready.length];
  if (!next) console.log('Nothing is ready.');
  else {
    const hold = reasonToHold(changedFiles(next.head.sha));
    console.log(`#${next.number}: ${hold ? `needs Jake, ${hold}` : 'may publish'}`);
    if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `number=${next.number}\nsha=${next.head.sha}\nhold=${(hold ?? '').replace(/[^\w ./"[\]-]/g, '')}\n`);
  }
}

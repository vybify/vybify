// Takes a picture of every launch that has none and keeps it in public/shots, so
// a maker can't swap their picture after it was approved.
// Needs Google Chrome and playwright-core (see .github/workflows/launch-shots.yml).
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const SITE = 'https://vybify.com';
const LIST = 'src/data/launch-shots.json';
const DIR = 'public/shots';
const MAX_PER_RUN = 25;
const RETRY_DAYS = 7;
const AT_ONCE = 4;
const DEADLINE = 75_000;
const MAX_BYTES = 600_000;
const SIZE = { width: 1200, height: 630 };

// This sitemap answers 503 when the database is down. The catalog just leaves launches out,
// which would look like every launch had been removed.
const sitemap = await fetch(`${SITE}/sitemap-launches.xml`);
if (!sitemap.ok) throw new Error(`Launch list unavailable: ${sitemap.status}`);
const live = [...(await sitemap.text()).matchAll(/\/launches\/([a-z0-9-]+)</g)].map((m) => m[1]);
const catalog = await (await fetch(`${SITE}/api/v1/catalog.json`)).json();
const launches = catalog.entries.filter((e) => e.id.startsWith('launch:') && /^[a-z0-9-]+$/.test(e.slug));
const known = new Set(launches.map((l) => l.slug));
if (!live.length || live.length !== known.size || live.some((slug) => !known.has(slug))) throw new Error('Launch list looks incomplete, so nothing was changed.');

const shots = JSON.parse(await readFile(LIST, 'utf8'));
await mkdir(DIR, { recursive: true });

const current = new Map(launches.map((l) => [l.slug, l.source_url]));
for (const [slug, shot] of Object.entries(shots)) {
  if (current.get(slug) === shot.url) continue;
  delete shots[slug];
  await rm(`${DIR}/${slug}.jpg`, { force: true });
}

const today = new Date().toISOString().slice(0, 10);
const daysSince = (day) => (Date.parse(today) - Date.parse(day)) / 86_400_000;
const todo = launches
  .filter((l) => !Object.hasOwn(shots, l.slug) || (shots[l.slug].failed && daysSince(shots[l.slug].failed) >= RETRY_DAYS))
  .slice(0, MAX_PER_RUN);

const browser = todo.length ? await chromium.launch({ channel: 'chrome', chromiumSandbox: true }) : null;
const queue = [...todo];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  while (queue.length) await shoot(queue.shift());
}));

const sorted = Object.fromEntries(Object.entries(shots).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(LIST, `${JSON.stringify(sorted, null, 2)}\n`);
if (browser) await within(10_000, browser.close()).catch(() => {});
process.exit(0);

async function shoot({ slug, source_url: url }) {
  const context = await browser.newContext({ viewport: SIZE, acceptDownloads: false, reducedMotion: 'reduce', locale: 'en-US' });
  try {
    const image = await within(DEADLINE, capture(context, url));
    await writeFile(`${DIR}/${slug}.jpg`, image);
    shots[slug] = { url, v: createHash('sha256').update(image).digest('hex').slice(0, 8) };
    console.log(`${slug}: ${Math.round(image.length / 1024)} KB`);
  } catch (err) {
    shots[slug] = { url, failed: today };
    console.log(`${slug}: no picture (${String(err).split('\n')[0]})`);
  } finally {
    await within(10_000, context.close()).catch(() => {});
  }
}

async function capture(context, url) {
  if (!/^https?:\/\//i.test(url)) throw new Error('not a web address');
  const page = await context.newPage();
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  // GitHub draws a clean card for every repo.
  const repo = url.match(/^https:\/\/github\.com\/([\w-]+\/[\w.-]+)/)?.[1];
  const res = await page.goto(repo ? `https://opengraph.githubassets.com/1/${repo}` : url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  if (!res?.ok()) throw new Error(`status ${res?.status()}`);
  await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {});
  await page.waitForTimeout(2_000);
  if (/just a moment|attention required|access denied|verify you are human/i.test(await page.title())) throw new Error('blocked by a robot check');
  if (repo) await page.addStyleTag({ content: 'body{margin:0!important;background:#fff!important}img{width:1200px!important;height:630px!important;object-fit:cover}' });
  else await page.evaluate(hideCookieBanners);
  const { hostname } = new URL(page.url());
  await settledPicture(page);
  // Closes most welcome popups.
  await page.keyboard.press('Escape');
  if (!repo) await page.evaluate(hidePopups);
  const image = await settledPicture(page, 3);
  // Never show something from inside the machine this runs on, or a site we were sent on to.
  const end = new URL(page.url());
  if (!/^https?:$/.test(end.protocol) || !/\.[a-z][a-z0-9-]+$/.test(end.hostname) || end.hostname !== hostname) throw new Error('led somewhere else');
  // An empty page squeezes down to almost nothing.
  if (image.length < 9_000) throw new Error('page came out blank');
  if (image.length > MAX_BYTES) throw new Error('picture too big');
  return image;
}

/** Many sites open with an intro. Wait until nothing has moved for 3 seconds, or take the last one if it never stops. */
async function settledPicture(page, tries = 7) {
  const take = () => page.screenshot({ type: 'jpeg', quality: 72, timeout: 15_000 });
  let last = await take();
  for (let i = 0, still = 0; i < tries && still < 2; i++) {
    await page.waitForTimeout(1_500);
    const next = await take();
    still = next.equals(last) ? still + 1 : 0;
    last = next;
  }
  return last;
}

/** A page can freeze its own tab, and some browser calls would then wait forever. */
function within(ms, work) {
  let timer;
  const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error('took too long')), ms); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Runs in the page. */
function hideCookieBanners() {
  for (const el of document.querySelectorAll('body *')) {
    const { position } = getComputedStyle(el);
    if ((position === 'fixed' || position === 'sticky') && /cookie|consent/i.test(el.textContent ?? '') && (el.textContent ?? '').length < 1500) {
      el.style.setProperty('display', 'none', 'important');
    }
  }
}

/** Runs in the page. Hides what floats over it, as long as there is a real page underneath. */
function hidePopups() {
  if (!document.body) return;
  const all = document.body.innerText.length;
  for (const el of document.querySelectorAll('body *')) {
    const { position, zIndex } = getComputedStyle(el);
    const { width, height } = el.getBoundingClientRect();
    const covers = position === 'fixed' && Number(zIndex) > 0 && width >= innerWidth * 0.95 && height >= innerHeight * 0.95;
    if ((covers || el.matches('[role="dialog"], dialog[open]')) && all - (el.innerText ?? '').length > 300) {
      el.style.setProperty('display', 'none', 'important');
    }
  }
}

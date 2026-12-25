import { normalizeUrl, parseRepo } from './launches';

export interface LinkPreview {
  url: string;
  name: string;
  tagline: string;
  image: string | null;
  github: string | null;
}

const MAX_BYTES = 512 * 1024;

/** Public web addresses only: no IP addresses, ports, or internal names. */
export function isPublicUrl(value: string): boolean {
  const normalized = normalizeUrl(value);
  if (!normalized) return false;
  const { hostname, port } = new URL(normalized);
  const host = hostname.replace(/\.$/, '').toLowerCase();
  if (port || host.startsWith('[') || /^[\d.]+$/.test(host) || /(^|\.)vybify\.com$/.test(host)) return false;
  return !/(^|\.)(localhost|local|internal|intranet|lan|home|corp|test|invalid|arpa)$/.test(host);
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text: string): string {
  return text
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
      if (code[0] !== '#') return NAMED[code.toLowerCase()] ?? whole;
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

export function readMeta(html: string): Record<string, string> {
  const meta: Record<string, string> = {};
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const attrs: Record<string, string> = {};
    for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
      attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
    }
    const key = (attrs.property ?? attrs.name)?.toLowerCase();
    if (key && attrs.content && !(key in meta)) meta[key] = decode(attrs.content);
  }
  const title = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];
  if (title) meta.title = decode(title);
  return meta;
}

/** Shorten to a whole word. */
export function clip(text: string, max: number): string {
  const chars = [...text];
  if (chars.length <= max) return text;
  const cut = chars.slice(0, max - 1).join('');
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/, '')}…`;
}

export function buildPreview(finalUrl: string, html: string): LinkPreview {
  const meta = readMeta(html);
  let image: string | null = null;
  const rawImage = meta['og:image:secure_url'] || meta['og:image'] || meta['twitter:image'];
  if (rawImage) {
    try {
      const resolved = new URL(rawImage, finalUrl).href;
      if (resolved.startsWith('https://') && isPublicUrl(resolved) && resolved.length <= 2048) image = resolved;
    } catch {}
  }

  const title = meta['og:title'] || meta.title || '';
  const { hostname } = new URL(finalUrl);
  const github = /^(www\.)?github\.com$/i.test(hostname) ? parseRepo(finalUrl) : null;
  if (github) {
    const about = title.match(/^(?:GitHub - )?[\w.-]+\/[\w.-]+: (.+)$/)?.[1] ?? '';
    return { url: finalUrl, name: clip(github.split('/')[1], 80), tagline: clip(about, 160), image, github };
  }

  const siteName = meta['og:site_name'];
  const name = siteName && siteName.length <= 40 ? siteName : title.split(/\s+[|–—·•-]\s+|:\s+/)[0];
  return {
    url: finalUrl,
    name: clip(name || hostname.replace(/^www\./, ''), 80),
    tagline: clip(meta['og:description'] || meta.description || meta['twitter:description'] || '', 160),
    image,
    github: null,
  };
}

async function readHtml(res: Response, headOnly: boolean): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let html = '';
  let size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) return html + decoder.decode();
    size += value.byteLength;
    html += decoder.decode(value, { stream: true });
    if (headOnly && /<\/head>/i.test(html.slice(-value.byteLength - 10))) break;
  }
  await reader.cancel();
  return html;
}

export class PageError extends Error {}

/** The words a visitor would see, without the code. */
export function pageText(html: string): string {
  return decode(
    html
      .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?(<\/\1\s*>|$)/gi, ' ')
      .replace(/<!--[\s\S]*?(-->|$)/g, ' ')
      .replace(/<[^>]*>/g, ' '),
  );
}

type Guard = (host: string) => Promise<void>;

/** Open a public address, checking every redirect. `guard` can refuse a host by throwing. */
export async function openPublic(input: string, accept: string, guard?: Guard): Promise<{ url: string; res: Response }> {
  let url = normalizeUrl(input);
  if (!url || !isPublicUrl(url)) throw new PageError('That does not look like a public web address.');

  const signal = AbortSignal.timeout(10_000);
  for (let hop = 0; hop < 5; hop++) {
    await guard?.(new URL(url).hostname);
    const res: Response = await fetch(url, {
      redirect: 'manual',
      signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; VybifyPreview/1.0; +https://vybify.com)', Accept: accept },
    });
    const location = res.headers.get('location');
    if (res.status < 300 || res.status >= 400 || !location) return { url, res };
    await res.body?.cancel();
    url = new URL(location, url).href;
    if (!isPublicUrl(url)) throw new PageError('That link redirects somewhere we can’t open.');
  }
  throw new PageError('That link redirects too many times.');
}

/** Fetch a public web page. Throws a readable PageError when the site won't give us one. */
export async function fetchPage(input: string, headOnly = false, guard?: Guard): Promise<{ url: string; html: string }> {
  const { url, res } = await openPublic(input, 'text/html', guard);
  if (!res.ok || !/html/i.test(res.headers.get('content-type') ?? '')) {
    await res.body?.cancel();
    throw new PageError(`We couldn’t read that page (${res.ok ? 'not a web page' : res.status}).`);
  }
  return { url, html: await readHtml(res, headOnly) };
}

/** Fetch a page's title, description and preview image. */
export async function fetchPreview(input: string): Promise<LinkPreview> {
  const { url, html } = await fetchPage(input, true);
  return buildPreview(url, html);
}

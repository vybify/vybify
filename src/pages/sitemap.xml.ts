import type { APIRoute } from 'astro';
import { BEST_LISTS, loadCatalog, pageUrl, SITE } from '../lib/catalog';
import { getCollection } from 'astro:content';

export const prerender = true;

export const GET: APIRoute = async () => {
  // Skills with nothing but a tagline are kept out of Google (see skills/[slug].astro).
  const thin = new Set((await getCollection('skills')).filter((e) => !e.body?.trim()).map((e) => `skill:${e.id}`));
  const entries = (await loadCatalog()).filter((e) => !thin.has(e.id));
  const urls = [
    `${SITE}/`,
    ...['browse', 'projects', 'skills', 'starter', 'trending', 'checked', 'agent-skill-safety'].map(pageUrl),
    ...BEST_LISTS.map((l) => pageUrl(`best/${l.slug}`)),
    ...entries.map((e) => e.vybify_url),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.replace(/&/g, '&amp;')}</loc></url>`).join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};

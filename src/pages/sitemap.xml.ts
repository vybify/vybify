import type { APIRoute } from 'astro';
import { loadCatalog, pageUrl, SITE } from '../lib/catalog';

export const prerender = true;

export const GET: APIRoute = async () => {
  const entries = await loadCatalog();
  const urls = [
    `${SITE}/`,
    ...['browse', 'projects', 'skills', 'starter'].map(pageUrl),
    ...entries.map((e) => e.vybify_url),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.replace(/&/g, '&amp;')}</loc></url>`).join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};

import type { APIRoute } from 'astro';
import { SITE } from '../lib/catalog';
import { launchPath, listLaunches } from '../lib/launches';

/** Launches go live between deploys, so they get their own sitemap built on request. */
export const GET: APIRoute = async ({ locals }) => {
  const launches = await listLaunches(locals.supabase, 1000).catch((err) => {
    console.error(err);
    return null;
  });
  if (!launches) return new Response('Temporarily unavailable', { status: 503 });
  const urls = [
    `  <url><loc>${SITE}/launches</loc></url>`,
    ...launches.map((l) => `  <url><loc>${SITE}${launchPath(l.slug)}</loc><lastmod>${l.published_at.slice(0, 10)}</lastmod></url>`),
  ];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};

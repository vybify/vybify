import type { APIRoute } from 'astro';
import { loadCatalog } from '../../../lib/catalog';

export const prerender = true;

/** GET /api/v1/catalog.json — the full public directory, for agents and scripts. */
export const GET: APIRoute = async () => {
  const entries = await loadCatalog();
  return new Response(JSON.stringify({ count: entries.length, entries }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};

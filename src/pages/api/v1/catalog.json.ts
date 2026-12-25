import type { APIRoute } from 'astro';
import { loadFullCatalog } from '../../../lib/launches';

/** GET /api/v1/catalog.json — the full public directory, for agents and scripts. */
export const GET: APIRoute = async ({ locals }) => {
  const entries = await loadFullCatalog(locals.supabase);
  return new Response(JSON.stringify({ count: entries.length, entries }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};

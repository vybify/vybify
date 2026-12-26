import type { APIRoute } from 'astro';
import { browseItems, type BrowseType } from '../../lib/browse';

export const prerender = true;

export const getStaticPaths = () => ['all', 'project', 'skill'].map((type) => ({ params: { type } }));

/** Everything the browse pages can search. They only fetch it once somebody searches, sorts or asks for more. */
export const GET: APIRoute = async ({ params }) =>
  new Response(JSON.stringify(await browseItems(params.type as BrowseType)), { headers: { 'Content-Type': 'application/json' } });

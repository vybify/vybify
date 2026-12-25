import type { APIRoute } from 'astro';
import { type ReviewPost, reviewPost } from '../../lib/review';

const send = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

/**
 * POST /api/review { nonce } — called by our database for each new post.
 * The one-time code is the only way in, and this only answers the caller:
 * nothing here can publish a post. The database acts on answers to its own requests.
 */
export const POST: APIRoute = async ({ request, locals }) => {
  const body = await request.json().catch(() => null);
  const nonce = body?.nonce;
  if (typeof nonce !== 'string' || !/^[0-9a-f-]{36}$/.test(nonce)) return send({ error: 'Not allowed' }, 403);

  const { data: post, error } = await locals.supabase.rpc('review_payload', { p_nonce: nonce });
  if (error) return send({ error: 'Database unavailable' }, 503);
  if (!post) return send({ error: 'Not allowed' }, 403);

  const ai = (locals as any).runtime?.env?.AI;
  if (!ai) return send({ error: 'AI is not set up' }, 503);
  try {
    return send(await reviewPost(ai, post as ReviewPost));
  } catch (err) {
    console.error('review failed', err);
    return send({ error: String(err).slice(0, 300) }, 503);
  }
};

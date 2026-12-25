import type { APIRoute } from 'astro';
import { fetchPreview } from '../../lib/link-preview';

const send = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

/** GET /api/link-preview?url= — fills in the posting form. Only for use by our own pages. */
export const GET: APIRoute = async ({ url, request, locals }) => {
  if (request.headers.get('sec-fetch-site') !== 'same-origin') return send({ error: 'Not allowed' }, 403);
  const limiter = (locals as any).runtime?.env?.PREVIEW_LIMIT;
  const visitor = request.headers.get('cf-connecting-ip') ?? 'unknown';
  if (limiter && !(await limiter.limit({ key: visitor })).success) return send({ error: 'That’s a lot of links. Wait a minute.' }, 429);
  const target = url.searchParams.get('url') ?? '';
  if (!target || target.length > 2048) return send({ error: 'Paste a link first.' }, 400);
  try {
    return send(await fetchPreview(target));
  } catch (err) {
    const message = err instanceof Error && /^(That|We)/.test(err.message) ? err.message : 'We couldn’t open that link.';
    return send({ error: message }, 422);
  }
};

import type { APIRoute } from 'astro';
import { loadCatalog } from '../../lib/catalog';
import { createSupabaseServerClient } from '../../lib/supabase';

const send = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Claims wait for review. The database fills in the GitHub name from the verified sign-in. */
export const POST: APIRoute = async ({ request, cookies }) => {
  const supabase = createSupabaseServerClient(request.headers.get('cookie'), cookies);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return send({ error: 'Not authenticated' }, 401);

  const { entry_type, entry_slug } = (await request.json().catch(() => null)) ?? {};
  const listed = (await loadCatalog()).some((e) => e.type === entry_type && e.slug === entry_slug);
  if (!listed) return send({ error: 'We couldn’t find that listing.' }, 404);

  const github = user.identities?.find((i) => i.provider === 'github')?.identity_data?.user_name;
  if (!github) return send({ error: 'Sign in with GitHub to claim a listing.', needs_github: true }, 400);

  const { data: owner } = await supabase
    .from('claims')
    .select('id')
    .eq('entry_type', entry_type)
    .eq('entry_slug', entry_slug)
    .eq('status', 'approved')
    .limit(1);
  if (owner?.length) return send({ error: 'This listing has already been claimed.' }, 409);

  const { error } = await supabase
    .from('claims')
    .insert({ user_id: user.id, entry_type, entry_slug, github_username: github, status: 'pending' });
  if (error?.code === '23505') return send({ error: 'You already sent a claim for this.' }, 409);
  if (error) {
    console.error('Claim failed:', error.code, error.message);
    return send({ error: 'Something went wrong. Try again.' }, 500);
  }
  return send({ claimed: true, status: 'pending' });
};

/** GET /api/claim?entry_type=project&entry_slug=foo — check claim status */
export const GET: APIRoute = async ({ request, cookies, url }) => {
  const supabase = createSupabaseServerClient(request.headers.get('cookie'), cookies);
  const entryType = url.searchParams.get('entry_type');
  const entrySlug = url.searchParams.get('entry_slug');

  if (!entryType || !entrySlug) {
    return new Response(JSON.stringify({ error: 'Missing params' }), { status: 400 });
  }

  const { data: { user } } = await supabase.auth.getUser();
  const { data: claims } = await supabase
    .from('claims')
    .select('id, user_id, github_username, status, profiles(display_name)')
    .eq('entry_type', entryType)
    .eq('entry_slug', entrySlug)
    .in('status', ['pending', 'approved']);
  // The approved owner if there is one, otherwise the viewer's own waiting claim.
  const claim = claims?.find((c) => c.status === 'approved') ?? claims?.find((c) => c.user_id === user?.id) ?? null;

  const hasGithub = !!user?.identities?.some((i) => i.provider === 'github');

  return new Response(JSON.stringify({
    claim: claim ? {
      status: claim.status,
      github_username: claim.github_username,
      owner_name: (claim.profiles as any)?.display_name ?? claim.github_username,
      is_mine: claim.user_id === user?.id,
    } : null,
    has_github: hasGithub,
    signed_in: !!user,
  }));
};

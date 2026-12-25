import type { APIRoute } from 'astro';
import { safeNext } from '../../lib/launches';

export const GET: APIRoute = async ({ url, locals, cookies, redirect }) => {
  const next = safeNext(cookies.get('vyb_next')?.value);
  const code = url.searchParams.get('code');

  if (!code) return redirect(url.searchParams.has('error') ? `/login?err=1&redirect=${encodeURIComponent(next)}` : next);

  const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error('Sign-in failed:', error.message);
    return redirect(`/login?err=1&redirect=${encodeURIComponent(next)}`);
  }
  cookies.delete('vyb_next', { path: '/' });
  return redirect(next);
};

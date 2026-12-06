import type { APIRoute } from 'astro';
import { ownerCookieMaxAge, ownerCookieName } from '../../lib/ownerAuth';
import { finishMagicLink } from '../../lib/ownerStore';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData().catch(() => null);
  const token = String(form?.get('token') || '').trim();
  const session = token ? await finishMagicLink(token).catch(() => '') : '';
  if (!session) return new Response(null, { status: 303, headers: { Location: '/owner?check=expired' } });
  cookies.set(ownerCookieName, session, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: ownerCookieMaxAge(),
  });
  return new Response(null, { status: 303, headers: { Location: '/owner' } });
};

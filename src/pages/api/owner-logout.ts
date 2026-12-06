import type { APIRoute } from 'astro';
import { ownerCookieName } from '../../lib/ownerAuth';
import { closeOwnerSession } from '../../lib/ownerStore';

export const prerender = false;

export const POST: APIRoute = async ({ cookies }) => {
  await closeOwnerSession(cookies.get(ownerCookieName)?.value).catch(() => undefined);
  cookies.set(ownerCookieName, '', {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return new Response(null, { status: 303, headers: { Location: '/owner' } });
};

import type { APIRoute } from 'astro';
import { createMemberAuth } from '../../lib/memberAuth';
import { townSetCookies } from '../../lib/memberGate';
import { shouldOnboard } from '../../lib/memberProfile';
import { profileFor } from '../../lib/memberStore';

export const prerender = false;

export const GET: APIRoute = async ({ request, url }) => {
  const auth = createMemberAuth(request);
  if (!auth) return new Response(null, { status: 303, headers: { Location: '/members?error=config' } });
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response(null, { status: 303, headers: { Location: '/members?error=session' } });
  const profile = await profileFor(session.user.id);
  const headers = new Headers({ Location: shouldOnboard(profile) ? '/my/onboarding' : '/my' });
  if (profile?.town) {
    for (const cookie of townSetCookies(profile.town, url.protocol === 'https:')) headers.append('Set-Cookie', cookie);
  }
  return new Response(null, { status: 303, headers });
};

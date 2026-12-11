import type { APIRoute } from 'astro';
import { createMemberAuth, googleSignInReady } from '../../lib/memberAuth';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!googleSignInReady()) return new Response(null, { status: 303, headers: { Location: '/members' } });
  const auth = createMemberAuth(request);
  if (!auth) return new Response(null, { status: 303, headers: { Location: '/members?error=config' } });
  const result = await auth.api.signInSocial({
    body: { provider: 'google', callbackURL: '/api/member-land', disableRedirect: true },
    headers: request.headers,
  });
  const url = result && typeof result === 'object' && 'url' in result ? String(result.url || '') : '';
  if (!url) return new Response(null, { status: 303, headers: { Location: '/members?error=session' } });
  return new Response(null, { status: 303, headers: { Location: url } });
};

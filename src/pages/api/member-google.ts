import type { APIRoute } from 'astro';
import { createMemberAuth, googleSignInReady } from '../../lib/memberAuth';
import { memberGoogleFallback, oauthRedirectResponse, setCookieLines } from '../../lib/memberGoogle';

export const prerender = false;

/** A failed view-transition fetch falls back to GET. Send that home instead of a 404. */
export const GET: APIRoute = () => new Response(null, { status: 303, headers: { Location: memberGoogleFallback } });

export const POST: APIRoute = async ({ request }) => {
  if (!googleSignInReady()) return new Response(null, { status: 303, headers: { Location: memberGoogleFallback } });
  const auth = createMemberAuth(request);
  if (!auth) return new Response(null, { status: 303, headers: { Location: '/members?error=config' } });
  const result = await auth.api.signInSocial({
    body: { provider: 'google', callbackURL: '/api/member-land', disableRedirect: true },
    headers: request.headers,
    returnHeaders: true,
  });
  const body = result.response;
  const url = body && typeof body === 'object' && 'url' in body ? String(body.url || '') : '';
  return oauthRedirectResponse(url, setCookieLines(result.headers));
};

/** Where a bare GET of the Google sign-in route should land. */
export const memberGoogleFallback = '/members';

/** Keep only a real navigation target. Reject script and protocol-relative URLs. */
export function safeOAuthLocation(value: string) {
  const location = value.trim();
  if (!location) return '';
  if (location.startsWith('/') && !location.startsWith('//')) return location;
  try {
    const url = new URL(location);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.toString();
  } catch {
    return '';
  }
  return '';
}

/**
 * A top-level 303 the browser can follow, with Better Auth's state cookies intact.
 * An empty or unsafe location goes back to the sign-in page and does not set cookies.
 */
export function oauthRedirectResponse(location: string, cookies: string[]) {
  const target = safeOAuthLocation(location);
  const headers = new Headers();
  if (!target) {
    headers.set('Location', '/members?error=session');
    return new Response(null, { status: 303, headers });
  }
  headers.set('Location', target);
  for (const cookie of cookies) {
    if (cookie) headers.append('Set-Cookie', cookie);
  }
  return new Response(null, { status: 303, headers });
}

export function setCookieLines(headers: Headers) {
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie();
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

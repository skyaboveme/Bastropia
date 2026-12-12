/** Where a finished sign-out lands. */
export const memberSignedOutPath = '/members?signed_out=1';

const sessionCookies = ['bastropia_member.session_token', 'bastropia_member.session_data'];
const expired = 'Thu, 01 Jan 1970 00:00:00 GMT';

function clearCookie(name: string, secure: boolean) {
  return `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=${expired}${secure ? '; Secure' : ''}`;
}

/** Expire the member session cookies, including the __Secure- names used on HTTPS. */
export function memberLogoutCookies(secure: boolean) {
  return sessionCookies.flatMap((name) => [
    clearCookie(name, secure),
    clearCookie(`__Secure-${name}`, true),
  ]);
}

export function memberLogoutResponse(secure: boolean) {
  const headers = new Headers({ Location: memberSignedOutPath });
  for (const cookie of memberLogoutCookies(secure)) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
}

/** A visit that is not a form post does not end the session. */
export function memberLogoutGetResponse() {
  return new Response(null, { status: 303, headers: { Location: '/members' } });
}

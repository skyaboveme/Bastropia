import type { APIRoute } from 'astro';
import { createMemberAuth } from '../../lib/memberAuth';
import { memberLogoutGetResponse, memberLogoutResponse } from '../../lib/memberLogout';
import { deleteCurrentMemberSession } from '../../lib/memberStore';

export const prerender = false;

export const GET: APIRoute = () => memberLogoutGetResponse();

export const POST: APIRoute = async ({ request, url }) => {
  const auth = createMemberAuth(request);
  if (auth) {
    const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
    const userId = session?.user?.id || '';
    const sessionId = session?.session?.id || '';
    if (userId && sessionId) await deleteCurrentMemberSession(userId, sessionId).catch(() => undefined);
  }
  return memberLogoutResponse(url.protocol === 'https:');
};

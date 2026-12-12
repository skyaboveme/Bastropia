import type { APIRoute } from 'astro';
import { createMemberAuth } from '../../lib/memberAuth';

export const prerender = false;

const headers = {
  'content-type': 'application/json',
  'cache-control': 'no-store',
};

/** Live session check for the nav. Static pages always render Sign in until this returns. */
export const GET: APIRoute = async ({ request }) => {
  try {
    const auth = createMemberAuth(request);
    if (!auth) return Response.json({ signedIn: false }, { headers });
    const session = await auth.api.getSession({ headers: request.headers });
    return Response.json({ signedIn: Boolean(session?.user) }, { headers });
  } catch {
    return Response.json({ signedIn: false }, { headers });
  }
};

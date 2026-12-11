import type { APIRoute } from 'astro';
import { createMemberAuth } from '../../../lib/memberAuth';

export const prerender = false;

const handle: APIRoute = async ({ request }) => {
  const auth = createMemberAuth(request);
  if (!auth) return new Response('Sign-in is not configured.', { status: 503 });
  return auth.handler(request);
};

export const GET = handle;
export const POST = handle;

import type { APIRoute } from 'astro';
import { createMemberAuth } from '../../lib/memberAuth';
import { memberTown, townSetCookies } from '../../lib/memberGate';
import { setProfileTown } from '../../lib/memberStore';

export const prerender = false;

export const POST: APIRoute = async ({ request, url }) => {
  const auth = createMemberAuth(request);
  const session = auth ? await auth.api.getSession({ headers: request.headers }) : null;
  if (!session) return new Response(null, { status: 303, headers: { Location: '/members' } });
  const form = await request.formData().catch(() => null);
  const town = memberTown(String(form?.get('town') || ''));
  if (!town) return new Response(null, { status: 303, headers: { Location: '/my?error=town' } });
  await setProfileTown(session.user.id, town);
  const headers = new Headers({ Location: '/my?town=1' });
  for (const cookie of townSetCookies(town, url.protocol === 'https:')) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
};

import type { APIRoute } from 'astro';
import { createMemberAuth } from '../../lib/memberAuth';
import { memberTown } from '../../lib/memberGate';
import { addSuggestion } from '../../lib/memberStore';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const auth = createMemberAuth(request);
  const session = auth ? await auth.api.getSession({ headers: request.headers }) : null;
  if (!session) return new Response(null, { status: 303, headers: { Location: '/members' } });
  const form = await request.formData().catch(() => null);
  const kind = String(form?.get('kind') || '') === 'tip' ? 'tip' : 'suggestion';
  const body = String(form?.get('body') || '').trim();
  if (body.length < 8) return new Response(null, { status: 303, headers: { Location: '/my?error=short' } });
  await addSuggestion(session.user.id, kind, body, memberTown(String(form?.get('town') || '')));
  return new Response(null, { status: 303, headers: { Location: '/my?saved=1' } });
};

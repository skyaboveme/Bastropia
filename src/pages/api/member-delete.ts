import type { APIRoute } from 'astro';
import { createMemberAuth } from '../../lib/memberAuth';
import { deleteMember } from '../../lib/memberStore';

export const prerender = false;

export const POST: APIRoute = async ({ request, url }) => {
  const auth = createMemberAuth(request);
  const session = auth ? await auth.api.getSession({ headers: request.headers }) : null;
  if (!session) return new Response(null, { status: 303, headers: { Location: '/members' } });
  const form = await request.formData().catch(() => null);
  if (String(form?.get('confirm') || '') !== 'delete') {
    return new Response(null, { status: 303, headers: { Location: '/my?error=confirm' } });
  }
  await deleteMember(session.user.id, session.user.email);
  const headers = new Headers({ Location: '/members?deleted=1' });
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  headers.append('Set-Cookie', `bastropia_member.session_token=; Path=/; Max-Age=0; SameSite=Lax${secure}`);
  headers.append('Set-Cookie', `__Secure-bastropia_member.session_token=; Path=/; Max-Age=0; SameSite=Lax; Secure`);
  return new Response(null, { status: 303, headers });
};

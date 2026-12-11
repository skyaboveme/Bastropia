import type { APIRoute } from 'astro';
import { createMemberAuth } from '../../lib/memberAuth';
import { townSetCookies } from '../../lib/memberGate';
import { readProfileSubmission, safeReturnPath } from '../../lib/memberProfile';
import { saveMemberProfile } from '../../lib/memberStore';

export const prerender = false;

export const POST: APIRoute = async ({ request, url }) => {
  const auth = createMemberAuth(request);
  const session = auth ? await auth.api.getSession({ headers: request.headers }) : null;
  if (!session) return new Response(null, { status: 303, headers: { Location: '/members' } });
  const form = await request.formData().catch(() => null);
  const back = safeReturnPath(String(form?.get('next') || ''));
  const parsed = readProfileSubmission({
    name: String(form?.get('name') || ''),
    town: String(form?.get('town') || ''),
    zip: String(form?.get('zip') || ''),
    school_district: String(form?.get('school_district') || ''),
    school_note: String(form?.get('school_note') || ''),
    work_location: String(form?.get('work_location') || ''),
    power_company: String(form?.get('power_company') || ''),
  });
  if (!parsed.ok) return new Response(null, { status: 303, headers: { Location: `${back}?error=${parsed.error}` } });
  const saved = await saveMemberProfile(session.user.id, parsed.value);
  if (saved !== 'saved') return new Response(null, { status: 303, headers: { Location: '/my?error=profile' } });
  const headers = new Headers({ Location: '/my?saved=1' });
  const town = parsed.value.town === 'Countywide' ? '' : parsed.value.town;
  for (const cookie of townSetCookies(town, url.protocol === 'https:')) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
};

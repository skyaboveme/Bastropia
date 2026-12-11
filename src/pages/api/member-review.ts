import type { APIRoute } from 'astro';
import { createMemberAuth } from '../../lib/memberAuth';
import { fileReport, saveReview } from '../../lib/memberStore';

export const prerender = false;

function back(slug: string, query: string) {
  return new Response(null, { status: 303, headers: { Location: `/directory/${encodeURIComponent(slug)}?${query}` } });
}

export const POST: APIRoute = async ({ request }) => {
  const auth = createMemberAuth(request);
  const session = auth ? await auth.api.getSession({ headers: request.headers }) : null;
  const form = await request.formData().catch(() => null);
  const slug = String(form?.get('business') || '').trim().slice(0, 120);
  if (!slug) return new Response(null, { status: 303, headers: { Location: '/directory' } });
  if (!session) return back(slug, 'review=signin');
  const action = String(form?.get('action') || 'review');
  if (action === 'report') {
    await fileReport(session.user.id, String(form?.get('review') || ''), String(form?.get('reason') || 'Reported'));
    return back(slug, 'review=reported');
  }
  const result = await saveReview(session.user.id, slug, String(form?.get('body') || ''));
  return back(slug, `review=${result}`);
};

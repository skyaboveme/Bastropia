import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { readSecret } from '../../lib/claimKit';
import { reviewAllowed } from '../../lib/ownerAuth';
import { saveReply, setReviewStatus } from '../../lib/memberStore';
import { pushAdminToken } from '../../lib/pushStore';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, url }) => {
  const allowed = reviewAllowed({
    hostname: url.hostname,
    cookie: cookies.get('bastropia_desk')?.value,
    authorization: request.headers.get('authorization'),
    deskKey: readSecret((env as { BASTROPIA_DESK_KEY?: string }).BASTROPIA_DESK_KEY, process.env.BASTROPIA_DESK_KEY),
    pushToken: pushAdminToken(),
  });
  if (!allowed) return new Response(null, { status: 303, headers: { Location: '/desk/reviews?auth=1' } });
  const form = await request.formData();
  const id = String(form.get('id') || '');
  const action = String(form.get('action') || '');
  if (action === 'approve' || action === 'decline') await setReviewStatus(id, action === 'approve' ? 'approved' : 'declined');
  if (action === 'reply') await saveReply(id, String(form.get('body') || ''));
  return new Response(null, { status: 303, headers: { Location: '/desk/reviews?saved=1' } });
};

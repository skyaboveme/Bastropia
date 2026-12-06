import type { APIRoute } from 'astro';
import { readSecret } from '../../lib/claimKit';
import { reviewAllowed } from '../../lib/ownerAuth';
import { pushAdminToken } from '../../lib/pushStore';
import { approveEdit, rejectEdit } from '../../lib/ownerStore';
import { env } from 'cloudflare:workers';

export const prerender = false;

function back(note = '') {
  const query = note ? `?${note}=1` : '';
  return new Response(null, { status: 303, headers: { Location: `/desk/edits${query}` } });
}

export const POST: APIRoute = async ({ request, cookies, url }) => {
  const deskKey = readSecret((env as { BASTROPIA_DESK_KEY?: string }).BASTROPIA_DESK_KEY, process.env.BASTROPIA_DESK_KEY);
  const allowed = reviewAllowed({
    hostname: url.hostname,
    cookie: cookies.get('bastropia_desk')?.value,
    authorization: request.headers.get('authorization'),
    deskKey,
    pushToken: pushAdminToken(),
  });
  if (!allowed) return back('auth');
  const form = await request.formData().catch(() => null);
  const id = String(form?.get('id') || '');
  const action = String(form?.get('action') || '');
  if (!id) return back();
  if (action === 'approve') {
    const result = await approveEdit(id).catch(() => 'missing' as const);
    return back(result === 'approved' ? 'approved' : result === 'no-listing' ? 'nolisting' : 'missing');
  }
  if (action === 'reject') {
    await rejectEdit(id).catch(() => undefined);
    return back('rejected');
  }
  return back();
};

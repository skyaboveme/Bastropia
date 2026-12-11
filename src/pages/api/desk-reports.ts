import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { readSecret } from '../../lib/claimKit';
import { handleReport } from '../../lib/memberStore';
import { reviewAllowed } from '../../lib/ownerAuth';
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
  if (!allowed) return new Response(null, { status: 303, headers: { Location: '/desk/reports?auth=1' } });
  const form = await request.formData();
  await handleReport(String(form.get('id') || ''));
  return new Response(null, { status: 303, headers: { Location: '/desk/reports?saved=1' } });
};

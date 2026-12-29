import type { APIRoute } from 'astro';
import { verifyTurnstile } from '../../lib/directoryClaim';
import { parseStoryTip, storyTipId, storyTipIpHash } from '../../lib/storyTips';
import { insertStoryTip, storyTipRateLimited } from '../../lib/storyTipsStore';
import { turnstileKeys } from '../../lib/turnstileKeys';

export const prerender = false;

function bounce(location: string) {
  return new Response(null, { status: 303, headers: { Location: location, 'cache-control': 'no-store' } });
}

function backPath(from: string, slug: string) {
  if (from.startsWith('/news/') && !from.includes('://')) return from.split('?')[0];
  if (slug) return `/news/${slug}`;
  return '/tips';
}

export const POST: APIRoute = async ({ request }) => {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bounce('/tips?error=form');
  }
  const input: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') input[key] = value;
  }
  const from = String(input.from || '/tips');
  const parsed = parseStoryTip(input);
  const dest = backPath(from, parsed.honeypot || !parsed.ok ? '' : parsed.fields.storySlug);
  if (parsed.honeypot) return bounce(`${dest}?tip=thanks`);
  if (!parsed.ok) return bounce(`${dest}?error=${parsed.error}`);

  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '';
  const keys = turnstileKeys();
  if (keys.secret) {
    const passed = await verifyTurnstile(parsed.fields.token, keys.secret, ip);
    if (!passed) return bounce(`${dest}?error=turnstile`);
  }

  try {
    const ipHash = await storyTipIpHash(ip);
    if (await storyTipRateLimited(ipHash)) return bounce(`${dest}?error=rate`);
    await insertStoryTip({
      id: storyTipId(),
      created_at: new Date().toISOString(),
      kind: parsed.fields.kind,
      message: parsed.fields.message,
      name: parsed.fields.name,
      email: parsed.fields.email,
      story_slug: parsed.fields.storySlug,
      ip_hash: ipHash,
    });
  } catch {
    return bounce(`${dest}?error=table`);
  }
  return bounce(`${dest}?tip=thanks&kind=${parsed.fields.kind}`);
};

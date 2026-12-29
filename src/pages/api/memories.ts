import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { readSecret } from '../../lib/claimKit';
import { verifyTurnstile } from '../../lib/directoryClaim';
import {
  MEMORIES_FORM_MAX_BYTES,
  MEMORIES_PHOTO_MAX_BYTES,
  memoriesAccepting,
  memoriesDeskAllowed,
  memoriesEntryId,
  memoriesIpHash,
  memoriesPhotoKey,
  parseMemoriesFields,
  sniffMemoriesPhoto,
} from '../../lib/memoriesContest';
import {
  deleteMemoriesPhoto,
  insertMemoriesEntry,
  memoriesEmailTaken,
  memoriesRateLimited,
  memoriesStoreReady,
  saveMemoriesPhoto,
} from '../../lib/memoriesStore';
import { newsletterTagIds, subscribeNewsletter } from '../../lib/newsletterSubscribe';
import { siteUrl } from '../../data/site';
import { turnstileKeys } from '../../lib/turnstileKeys';

export const prerender = false;

function bounce(location: string) {
  return new Response(null, { status: 303, headers: { Location: location, 'cache-control': 'no-store' } });
}

function kitKey() {
  let apiKey = '';
  let apiSecret = '';
  try {
    const bag = env as { KIT_API_KEY?: string; KIT_API_SECRET?: string };
    apiKey = typeof bag.KIT_API_KEY === 'string' ? bag.KIT_API_KEY : '';
    apiSecret = typeof bag.KIT_API_SECRET === 'string' ? bag.KIT_API_SECRET : '';
  } catch {
    /* Local preview has no Workers binding. */
  }
  return readSecret(apiKey, process.env.KIT_API_KEY) || readSecret(apiSecret, process.env.KIT_API_SECRET);
}

function deskBinding() {
  try {
    return (env as { BASTROPIA_DESK_KEY?: string }).BASTROPIA_DESK_KEY;
  } catch {
    return '';
  }
}

export const POST: APIRoute = async ({ request, cookies, url }) => {
  const preview = url.searchParams.get('preview') || '';
  const deskOk = memoriesDeskAllowed(url.hostname, cookies.get('bastropia_desk')?.value, deskBinding());
  if (!memoriesAccepting(new Date(), preview, deskOk)) return bounce('/memories?error=closed');

  const length = Number(request.headers.get('content-length') || 0);
  if (length > MEMORIES_FORM_MAX_BYTES) return bounce('/memories?error=contestPhoto');

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bounce('/memories?error=form');
  }

  const input: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') input[key] = value;
  }
  const parsed = parseMemoriesFields(input);
  if (parsed.honeypot) return bounce('/memories/thanks');
  if (!parsed.ok) return bounce(`/memories?error=${encodeURIComponent(parsed.error)}${preview === 'open' && deskOk ? '&preview=open' : ''}`);

  const photo = form.get('photo');
  if (!photo || typeof photo === 'string' || !('arrayBuffer' in photo) || photo.size <= 0) {
    return bounce(`/memories?error=contestPhoto${preview === 'open' && deskOk ? '&preview=open' : ''}`);
  }
  if (photo.size > MEMORIES_PHOTO_MAX_BYTES) {
    return bounce(`/memories?error=contestPhoto${preview === 'open' && deskOk ? '&preview=open' : ''}`);
  }

  const bytes = await photo.arrayBuffer();
  const kind = sniffMemoriesPhoto(new Uint8Array(bytes));
  if (!kind) return bounce(`/memories?error=contestPhoto${preview === 'open' && deskOk ? '&preview=open' : ''}`);

  const keys = turnstileKeys();
  if (keys.secret) {
    const ip = request.headers.get('cf-connecting-ip') || '';
    const passed = await verifyTurnstile(parsed.fields.token, keys.secret, ip);
    if (!passed) return bounce(`/memories?error=turnstile${preview === 'open' && deskOk ? '&preview=open' : ''}`);
  }

  if (!memoriesStoreReady()) return bounce('/memories?error=save');

  const ipHash = await memoriesIpHash(request.headers.get('cf-connecting-ip') || '');
  try {
    if (await memoriesRateLimited(ipHash)) return bounce('/memories?error=rate');
    if (await memoriesEmailTaken(parsed.fields.email)) return bounce('/memories?error=duplicate');
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'memories table missing') return bounce('/memories?error=table');
    return bounce('/memories?error=save');
  }

  const id = memoriesEntryId();
  const photoKey = memoriesPhotoKey(id, kind.ext);
  try {
    await saveMemoriesPhoto(photoKey, bytes, kind.mime);
    await insertMemoriesEntry({
      id,
      created_at: new Date().toISOString(),
      name: parsed.fields.name,
      email: parsed.fields.email,
      city: parsed.fields.city,
      year_approx: parsed.fields.year,
      place: parsed.fields.place,
      story: parsed.fields.story,
      photo_key: photoKey,
      photo_type: kind.mime,
      photo_name: (photo.name || `photo.${kind.ext}`).slice(0, 180),
      photo_bytes: photo.size,
      permission: 1,
      rules: 1,
      newsletter: parsed.fields.newsletter ? 1 : 0,
      ip_hash: ipHash,
    });
  } catch (error) {
    await deleteMemoriesPhoto(photoKey).catch(() => undefined);
    const message = error instanceof Error ? error.message : '';
    if (message === 'duplicate') return bounce('/memories?error=duplicate');
    if (message === 'memories table missing') return bounce('/memories?error=table');
    console.error('memories entry save failed');
    return bounce('/memories?error=save');
  }

  if (parsed.fields.newsletter) {
    const result = await subscribeNewsletter(
      {
        email: parsed.fields.email,
        tagIds: newsletterTagIds([]),
        referrer: `${siteUrl}/memories`,
      },
      kitKey(),
    );
    if (!result.ok) console.warn('memories newsletter opt-in skipped', result.error);
  }

  return bounce('/memories/thanks');
};

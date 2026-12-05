import type { APIRoute } from 'astro';
import { saveDirectoryClaim } from '../../lib/businessDb';
import { claimDeskNotice, claimPayload, matchClaimListing, parseClaimSubmission, sanitizeClaimAttribution, verifyTurnstile } from '../../lib/directoryClaim';
import { loadDirectoryEntries } from '../../lib/directoryFeed';
import { notifyFormspree } from '../../lib/formspree';
import { turnstileKeys } from '../../lib/turnstileKeys';

export const prerender = false;

function bounce(location: string) {
  return new Response(null, { status: 303, headers: { Location: location } });
}

export const POST: APIRoute = async ({ request }) => {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 30_000) return bounce('/directory/claim?error=form');
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bounce('/directory/claim?error=form');
  }
  const input: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') input[key] = value;
  }
  const back = (error: string) => {
    const query = new URLSearchParams();
    const id = (input.listing_id || '').trim().slice(0, 300);
    if (id) query.set('id', id);
    query.set('error', error);
    const attr = sanitizeClaimAttribution(input);
    if (attr.utmSource) query.set('utm_source', attr.utmSource);
    if (attr.utmCampaign) query.set('utm_campaign', attr.utmCampaign);
    if (attr.listingSlug) query.set('b', attr.listingSlug);
    query.set('heard_from', attr.heardFrom);
    return bounce(`/directory/claim?${query}`);
  };
  const parsed = parseClaimSubmission(input);
  if (parsed.honeypot) return bounce('/directory/claim/thanks');
  if (!parsed.ok) return back(parsed.error);
  const listing = matchClaimListing(await loadDirectoryEntries(), parsed.listingId);
  if (!listing) return back('claim');
  const payload = claimPayload(listing, parsed);
  if ('error' in payload) return back(payload.error);
  const ip = request.headers.get('cf-connecting-ip') || '';
  const passed = await verifyTurnstile(parsed.token, turnstileKeys().secret, ip);
  if (!passed) return back('turnstile');
  try {
    const id = await saveDirectoryClaim(listing, payload);
    await notifyFormspree(claimDeskNotice(listing, payload));
    return bounce(`/directory/claim/thanks?id=${encodeURIComponent(id)}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'claim columns missing') return back('columns');
    return back('save');
  }
};

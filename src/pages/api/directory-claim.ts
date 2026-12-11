import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { publicListingUrl, sendClaimAlert } from '../../lib/claimAlert';
import { saveDirectoryClaim } from '../../lib/businessDb';
import { claimDeskNotice, claimPayload, matchClaimListing, parseClaimSubmission, sanitizeClaimAttribution, verifyTurnstile } from '../../lib/directoryClaim';
import { loadDirectoryEntries } from '../../lib/directoryFeed';
import { notifyFormspree } from '../../lib/formspree';
import type { AlertEmailBinding } from '../../lib/stripeWebhook';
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
    const attr = payload.attribution;
    const alert = sendClaimAlert((env as { PAYMENT_ALERT_EMAIL?: AlertEmailBinding }).PAYMENT_ALERT_EMAIL, {
      kind: 'claim',
      name: listing.name,
      listingUrl: publicListingUrl(listing.href, listing.slug),
      claimantName: payload.ownerName,
      email: payload.ownerEmail,
      phone: payload.ownerPhone,
      at: new Date().toISOString(),
      utmSource: attr?.utmSource,
      utmCampaign: attr?.utmCampaign,
      listingSlug: attr?.listingSlug,
      heardFrom: attr?.heardFrom,
    });
    await Promise.all([notifyFormspree(claimDeskNotice(listing, payload)).catch(() => false), alert]);
    const thanks = new URLSearchParams({ id });
    if (attr?.utmSource) thanks.set('utm_source', attr.utmSource);
    return bounce(`/directory/claim/thanks?${thanks}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'claim columns missing') return back('columns');
    return back('save');
  }
};

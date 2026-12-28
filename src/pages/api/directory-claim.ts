import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { publicListingUrl, sendClaimAlert } from '../../lib/claimAlert';
import { readSecret } from '../../lib/claimKit';
import { saveDirectoryClaim } from '../../lib/businessDb';
import { claimDeskNotice, claimErrorLocation, claimPayload, matchClaimListing, parseClaimSubmission, sanitizeClaimAttribution, verifyTurnstile } from '../../lib/directoryClaim';
import { featuredFunnelFromSearch, withFeaturedFunnel } from '../../lib/featuredFunnel';
import { loadDirectoryEntries } from '../../lib/directoryFeed';
import { markClaimNewsletterOptIn, type OfferDb } from '../../lib/featuredCompOffer';
import { notifyFormspree } from '../../lib/formspree';
import { newsletterTagIds, subscribeNewsletter } from '../../lib/newsletterSubscribe';
import { siteUrl } from '../../data/site';
import type { AlertEmailBinding } from '../../lib/stripeWebhook';
import { turnstileKeys } from '../../lib/turnstileKeys';

export const prerender = false;

function bounce(location: string) {
  return new Response(null, { status: 303, headers: { Location: location } });
}

export const POST: APIRoute = async ({ request }) => {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 30_000) return bounce(claimErrorLocation({ error: 'form' }));
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bounce(claimErrorLocation({ error: 'form' }));
  }
  const input: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') input[key] = value;
  }
  const back = (error: string) => {
    const attr = sanitizeClaimAttribution(input);
    const location = claimErrorLocation({
      listingId: input.listing_id,
      error,
      utmSource: attr.utmSource,
      utmCampaign: attr.utmCampaign,
      listingSlug: attr.listingSlug,
      heardFrom: attr.heardFrom,
    });
    return bounce(withFeaturedFunnel(location, featuredFunnelFromSearch(new URLSearchParams(input))));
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
    const db = (env as { DB?: OfferDb }).DB;
    if (db) await markClaimNewsletterOptIn(db, id, parsed.newsletter).catch(() => false);
    if (parsed.newsletter) {
      const kitKey = readSecret((env as { KIT_API_KEY?: string }).KIT_API_KEY, process.env.KIT_API_KEY);
      await subscribeNewsletter(
        { email: payload.ownerEmail, tagIds: newsletterTagIds([]), referrer: `${siteUrl}/directory/claim` },
        kitKey,
      ).catch(() => ({ ok: false as const, error: 'send' as const }));
    }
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
    const funnel = featuredFunnelFromSearch(new URLSearchParams(input));
    if (funnel.utmMedium) thanks.set('utm_medium', funnel.utmMedium);
    if (funnel.utmCampaign) thanks.set('utm_campaign', funnel.utmCampaign);
    if (funnel.utmContent) thanks.set('utm_content', funnel.utmContent);
    if (funnel.ref) thanks.set('ref', funnel.ref);
    return bounce(`/directory/claim/thanks?${thanks}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'claim columns missing') return back('columns');
    return back('save');
  }
};

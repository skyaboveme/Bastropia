import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { siteUrl } from '../../data/site';
import { changedFields, cleanEdit, editHasChanges } from '../../lib/ownerEdits';
import { ownerCookieName } from '../../lib/ownerAuth';
import { editAlertMessage, sendOwnerMail } from '../../lib/ownerMail';
import { listingsForEmail, pendingEditFor, readSessionEmail, saveListingEdit } from '../../lib/ownerStore';
import type { AlertEmailBinding } from '../../lib/stripeWebhook';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  const email = await readSessionEmail(cookies.get(ownerCookieName)?.value);
  if (!email) return new Response(null, { status: 303, headers: { Location: '/owner' } });
  const form = await request.formData().catch(() => null);
  if (!form) return new Response(null, { status: 303, headers: { Location: '/owner?edit=again' } });
  const slug = String(form.get('slug') || '');
  const listings = await listingsForEmail(email);
  const listing = listings.find((item) => item.slug === slug);
  if (!listing) return new Response(null, { status: 303, headers: { Location: '/owner' } });
  const next = cleanEdit({
    hours: String(form.get('hours') || ''),
    phone: String(form.get('phone') || ''),
    address: String(form.get('address') || ''),
    details: String(form.get('details') || ''),
    website: String(form.get('website') || ''),
    photo_url: String(form.get('photo_url') || ''),
  });
  const diff = changedFields(
    {
      hours: listing.hours,
      phone: listing.phone,
      address: listing.address,
      details: listing.details,
      website: listing.website,
      photo_url: listing.photoUrl,
    },
    next,
  );
  const back = `/owner?slug=${encodeURIComponent(slug)}`;
  if (!editHasChanges(diff)) return new Response(null, { status: 303, headers: { Location: `${back}&edit=same` } });
  const existing = await pendingEditFor(slug);
  if (existing) return new Response(null, { status: 303, headers: { Location: `${back}&edit=pending` } });
  try {
    await saveListingEdit({ slug, businessId: listing.id, email, payload: diff });
  } catch (error) {
    console.error('owner edit failed', error instanceof Error ? error.message : 'save');
    return new Response(null, { status: 303, headers: { Location: `${back}&edit=again` } });
  }
  const changes = Object.entries(diff)
    .map(([key, value]) => `${key}: ${value || '(cleared)'}`)
    .join('; ');
  await sendOwnerMail((env as { PAYMENT_ALERT_EMAIL?: AlertEmailBinding }).PAYMENT_ALERT_EMAIL, editAlertMessage({
    name: listing.name,
    listingUrl: `${siteUrl}/${slug}`,
    email,
    slug,
    at: new Date().toISOString(),
    changes,
  }));
  return new Response(null, { status: 303, headers: { Location: `${back}&edit=pending` } });
};

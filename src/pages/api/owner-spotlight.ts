import type { APIRoute } from 'astro';
import { useIncludedSpotlight } from '../../lib/memberSpotlight';
import { ownerCookieName } from '../../lib/ownerAuth';
import { isMember } from '../../lib/ownerPlans';
import { listingsForEmail, purchasesFor, readSessionEmail } from '../../lib/ownerStore';

export const prerender = false;

function back(query: string) {
  return new Response(null, { status: 303, headers: { Location: `/owner?${query}` } });
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const email = await readSessionEmail(cookies.get(ownerCookieName)?.value);
  if (!email) return back('');
  const form = await request.formData().catch(() => null);
  const eventId = String(form?.get('event') || '').trim();
  if (!eventId) return back('spotlight=missing');
  const listings = await listingsForEmail(email);
  const purchaseRows = await Promise.all(listings.map((item) => purchasesFor(item.slug)));
  const purchases = purchaseRows.flat();
  const member = listings.some((item) => isMember(item.tier, purchases, Boolean(item.complimentaryFeatured)));
  if (!member) return back('spotlight=member');
  const result = await useIncludedSpotlight(email, eventId);
  if (!result.ok) return back(`spotlight=${result.reason}`);
  return back(result.listed ? 'spotlight=used' : 'spotlight=recorded');
};

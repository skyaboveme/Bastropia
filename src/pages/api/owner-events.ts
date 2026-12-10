import type { APIRoute } from 'astro';
import { addBizEvent, deleteBizEvent } from '../../lib/businessDb';
import { ownerCookieName } from '../../lib/ownerAuth';
import { listingsForEmail, readSessionEmail } from '../../lib/ownerStore';

export const prerender = false;

function back(slug: string, note: string) {
  const query = new URLSearchParams();
  if (slug) query.set('slug', slug);
  if (note) query.set('event', note);
  const suffix = query.toString();
  return new Response(null, { status: 303, headers: { Location: `/owner${suffix ? `?${suffix}` : ''}` } });
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const email = await readSessionEmail(cookies.get(ownerCookieName)?.value);
  if (!email) return back('', '');
  const form = await request.formData().catch(() => null);
  if (!form) return back('', 'again');
  const slug = String(form.get('slug') || '');
  const listings = await listingsForEmail(email);
  const listing = listings.find((item) => item.slug === slug && item.source === 'business');
  if (!listing) return back(slug, 'again');
  const action = String(form.get('action') || '');
  try {
    if (action === 'event') {
      const title = String(form.get('title') || '');
      const starts = String(form.get('starts') || '');
      if (title && starts) {
        await addBizEvent(listing.id, {
          title,
          starts,
          ends: String(form.get('ends') || ''),
          venue: String(form.get('venue') || ''),
          details: String(form.get('details') || ''),
        });
      }
    }
    if (action === 'delete-event') await deleteBizEvent(listing.id, String(form.get('id') || ''));
  } catch {
    return back(slug, 'again');
  }
  return back(slug, 'saved');
};

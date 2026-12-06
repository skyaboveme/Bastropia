import type { APIRoute } from 'astro';
import { chicagoDate, isBotUserAgent, listingEventOk, listingSlugOk, sameOrigin } from '../../lib/listingMetrics';
import { recordListingEvent } from '../../lib/ownerStore';

export const prerender = false;

function done() {
  return new Response(null, { status: 204 });
}

export const POST: APIRoute = async ({ request }) => {
  if (isBotUserAgent(request.headers.get('user-agent') || '')) return done();
  if (!sameOrigin(request.headers.get('origin'), request.headers.get('host') || '')) return done();
  let body: { slug?: unknown; event?: unknown } = {};
  try {
    body = (await request.json()) as { slug?: unknown; event?: unknown };
  } catch {
    return done();
  }
  const slug = typeof body.slug === 'string' ? body.slug : '';
  const event = typeof body.event === 'string' ? body.event : '';
  if (!listingSlugOk(slug) || !listingEventOk(event)) return done();
  try {
    await recordListingEvent(slug, chicagoDate(new Date()), event);
  } catch (error) {
    console.error('listing event failed', error instanceof Error ? error.message : 'save');
  }
  return done();
};

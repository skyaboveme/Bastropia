import type { APIRoute } from 'astro';
import { buildIcs } from '../../lib/ics';
import { legacyEventRedirect, listedEventFor, listEvents } from '../../lib/eventSource';

export const prerender = false;

export const GET: APIRoute = async ({ params, site, redirect }) => {
  const id = params.id ?? '';
  const { events } = await listEvents();
  const picked = listedEventFor(events, id);
  if (picked && picked.id !== id) return redirect(`/ics/${picked.id}`, 301);
  const target = await legacyEventRedirect(id);
  if (target) return redirect(target, 301);
  const event = picked ?? events.find((item) => item.id === id);
  if (!event) return new Response('Not found', { status: 404 });
  const pageUrl = new URL(`/events/${id}`, site).toString();
  return new Response(buildIcs(event, pageUrl), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${id}.ics"`,
    },
  });
};

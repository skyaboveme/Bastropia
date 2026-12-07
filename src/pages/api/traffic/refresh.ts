import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { refreshWazeTraffic } from '../../../lib/wazeTrafficStore';

export const prerender = false;

function secretOk(request: Request) {
  const secret = ((env as { TRAFFIC_REFRESH_TOKEN?: string }).TRAFFIC_REFRESH_TOKEN || '').trim();
  if (!secret) return false;
  const header = request.headers.get('authorization') || '';
  const presented = header.slice(0, 7).toLowerCase() === 'bearer ' ? header.slice(7).trim() : '';
  return presented.length === secret.length && presented === secret;
}

/** Manual check. Without TRAFFIC_REFRESH_TOKEN this is a 404 and does not call Apify. */
export const POST: APIRoute = async ({ request }) => {
  if (!secretOk(request)) return new Response(null, { status: 404 });
  const result = await refreshWazeTraffic({ force: true });
  return new Response(
    JSON.stringify({
      ran: result.ran,
      reason: result.reason,
      alerts: result.snapshot?.alerts.length ?? 0,
      jams: result.snapshot?.jams.length ?? 0,
    }),
    { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } },
  );
};

export const GET: APIRoute = () => new Response(null, { status: 404 });

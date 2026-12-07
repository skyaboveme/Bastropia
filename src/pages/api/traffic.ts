import type { APIRoute } from 'astro';
import { readWazeSnapshot } from '../../lib/wazeTrafficStore';

export const prerender = false;

/** Latest stored Waze check. This route does not call Apify. */
export const GET: APIRoute = async () => {
  const snapshot = await readWazeSnapshot();
  const body = snapshot ?? { fetchedAt: null, alerts: [], jams: [] };
  return new Response(JSON.stringify(body), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  });
};

import type { APIRoute } from 'astro';
import { readRainReport } from '../../lib/rainStore';

export const prerender = false;

/** Stored LCRA snapshot. This route does not call Hydromet. */
export const GET: APIRoute = async () => {
  const report = await readRainReport();
  const body = report ?? { fetchedAt: null, gauges: [], countyWeek: null };
  return new Response(JSON.stringify(body), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=600',
    },
  });
};

export const prerender = false;

import type { APIRoute } from 'astro';
import { gridCard } from '../../lib/grid';
import { getGrid } from '../../lib/gridStore';

export const GET: APIRoute = async () => {
  const report = await getGrid().catch(() => null);
  const card = gridCard(report);
  return new Response(JSON.stringify({ report, card }), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  });
};

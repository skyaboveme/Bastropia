export const prerender = false;

import type { APIRoute } from 'astro';
import { pollenCard } from '../../lib/pollen';
import { getPollen } from '../../lib/pollenStore';

export const GET: APIRoute = async () => {
  const report = await getPollen().catch(() => null);
  const card = pollenCard(report);
  return new Response(JSON.stringify({ report, card }), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=600',
    },
  });
};

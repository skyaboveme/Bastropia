import type { APIRoute } from 'astro';
import { lotteryCard } from '../../lib/lottery';
import { currentLottery } from '../../lib/lotteryStore';

export const prerender = false;

/**
 * Stored Texas Lottery snapshot (KV, refreshed hourly by the worker cron),
 * or the snapshot built into this deploy. This route does not call
 * texaslottery.com.
 */
export const GET: APIRoute = async () => {
  const snapshot = await currentLottery();
  const body = { ...snapshot, card: lotteryCard(snapshot) };
  return new Response(JSON.stringify(body), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300, stale-while-revalidate=900',
    },
  });
};

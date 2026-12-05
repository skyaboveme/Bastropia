import type { APIRoute } from 'astro';
import { getSportScores, scoreboardHasLive } from '../../lib/fridayScores';

export const prerender = false;

/** Short cache so a live game can move without a new deploy. */
export const GET: APIRoute = async () => {
  const [football, basketball] = await Promise.all([
    getSportScores('football', 60_000).catch(() => []),
    getSportScores('basketball', 60_000).catch(() => []),
  ]);
  const body = {
    live: scoreboardHasLive([football, basketball]),
    football: football.map(publicScore),
    basketball: basketball.map(publicScore),
  };
  return new Response(JSON.stringify(body), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=30, s-maxage=60',
    },
  });
};

function publicScore(score: Awaited<ReturnType<typeof getSportScores>>[number]) {
  return {
    id: score.id,
    school: score.school,
    mascot: score.mascot,
    live: score.live,
    last: score.last,
    next: score.next,
  };
}

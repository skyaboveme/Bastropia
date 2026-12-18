import type { APIRoute } from 'astro';
import { FILM_ALLEY_SHOWTIMES, THEATER, THEATER_ADDRESS } from '../../lib/movies';
import { currentMovies } from '../../lib/moviesStore';

export const prerender = false;

/**
 * Film Alley Bastrop showtimes. Reads the KV copy the hourly cron keeps,
 * fetches the theater's feed live when that copy is old, and falls back to
 * the last good copy (stale: true) when the feed is down.
 */
export const GET: APIRoute = async () => {
  const { snapshot, stale } = await currentMovies();
  const theater = { name: THEATER.name, address: THEATER_ADDRESS, phone: THEATER.phone, showtimesUrl: FILM_ALLEY_SHOWTIMES };
  if (!snapshot) {
    return new Response(JSON.stringify({ error: 'Showtimes are not available right now.', theater }), {
      status: 503,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }
  return new Response(JSON.stringify({ ...snapshot, stale, theater }), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': stale ? 'public, max-age=60' : 'public, max-age=300, stale-while-revalidate=900',
    },
  });
};

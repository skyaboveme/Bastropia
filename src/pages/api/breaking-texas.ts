export const prerender = false;

import type { APIRoute } from 'astro';
import { BREAKING_CACHE_SECONDS } from '../../lib/breakingTexas';
import { loadBreakingTexas } from '../../lib/breakingTexasLoad';

function cacheOf() {
  try {
    return typeof caches === 'undefined' ? null : caches.default;
  } catch {
    return null;
  }
}

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const key = new Request(new URL('/api/breaking-texas', url.origin).toString(), { method: 'GET' });
  const cache = cacheOf();
  if (cache) {
    try {
      const hit = await cache.match(key);
      if (hit) return hit;
    } catch {
      /* a cache miss is just a live read */
    }
  }
  let items: { title: string; outlet: string; url: string; published: string }[] = [];
  try {
    items = await loadBreakingTexas();
  } catch {
    items = [];
  }
  const response = new Response(JSON.stringify({ items }), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, max-age=${BREAKING_CACHE_SECONDS}, s-maxage=${BREAKING_CACHE_SECONDS}`,
    },
  });
  if (cache) {
    const stored = response.clone();
    stored.headers.set('cache-control', `public, max-age=${BREAKING_CACHE_SECONDS}`);
    try {
      await cache.put(key, stored);
    } catch {
      /* the response still goes out */
    }
  }
  return response;
};

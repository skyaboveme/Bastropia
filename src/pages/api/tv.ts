import type { APIRoute } from 'astro';
import { currentTvCatalog } from '../../lib/tvCatalogStore';
import { toClientVideo } from '../../lib/tvCatalog';

export const prerender = false;

/**
 * Catalog snapshot plus the server clock. /tv polls this to correct the
 * viewer's clock and to pick up a new catalog at a slot boundary.
 */
export const GET: APIRoute = async () => {
  const catalog = await currentTvCatalog();
  return new Response(JSON.stringify({ now: Date.now(), version: catalog.version, videos: catalog.videos.map(toClientVideo) }), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
};

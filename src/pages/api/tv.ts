import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { currentTvCatalog } from '../../lib/tvCatalogStore';
import { toClientVideo } from '../../lib/tvCatalog';
import { mergeStoryVideos, storyVideosFromNews, type NewsVideo } from '../../lib/tvNews';

export const prerender = false;

/**
 * Catalog snapshot plus the server clock. /tv polls this to correct the
 * viewer's clock and to pick up a new catalog at a slot boundary.
 * Story clips from published news are merged in so vertical Shorts stay
 * available; the page filters that day's news in America/Chicago.
 */
export const GET: APIRoute = async () => {
  const [catalog, news] = await Promise.all([currentTvCatalog(), getCollection('news').catch(() => [])]);
  const catalogVideos: NewsVideo[] = catalog.videos.map((v) => ({
    ...toClientVideo(v),
    href: v.source === 'mp4' ? v.src : `https://www.youtube.com/watch?v=${v.videoId}`,
  }));
  const stories = storyVideosFromNews(
    news.map((s) => ({ id: s.id, title: s.data.title, pubDate: s.data.pubDate, video: s.data.video })),
    catalogVideos,
  );
  const videos = mergeStoryVideos(catalogVideos, stories);
  return new Response(JSON.stringify({ now: Date.now(), version: `${catalog.version}:${stories.map((s) => s.videoId).join(',')}`, videos }), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
};

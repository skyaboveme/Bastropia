import type { APIRoute } from 'astro';
import { siteUrl } from '../data/site';
import { renderUrlset } from '../lib/crawlSitemap';
import { loadCrawlSitemaps } from '../lib/loadCrawlSitemaps';

export const prerender = false;

export const GET: APIRoute = async () => {
  const sets = await loadCrawlSitemaps();
  return new Response(renderUrlset(sets.stories, siteUrl), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};

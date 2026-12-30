import type { APIRoute } from 'astro';
import { siteUrl } from '../data/site';
import { indexLastmod, renderSitemapIndex } from '../lib/crawlSitemap';
import { loadCrawlSitemaps } from '../lib/loadCrawlSitemaps';

export const prerender = false;

/** Sitemap index. Google already has this URL; the child sitemaps are the URL lists. */
export const GET: APIRoute = async () => {
  const sets = await loadCrawlSitemaps();
  const items = [
    { loc: `${siteUrl}/sitemap-stories.xml`, lastmod: indexLastmod(sets.stories) },
    { loc: `${siteUrl}/sitemap-pages.xml`, lastmod: indexLastmod(sets.pages) },
    ...(sets.events.length ? [{ loc: `${siteUrl}/sitemap-events.xml`, lastmod: indexLastmod(sets.events) }] : []),
    { loc: `${siteUrl}/news-sitemap.xml` },
    { loc: `${siteUrl}/video-sitemap.xml` },
  ];
  return new Response(renderSitemapIndex(items, siteUrl), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};

import type { APIRoute } from 'astro';
import { loadVideoSitemapItems } from '../lib/loadVideoSitemap';
import { renderVideoSitemap } from '../lib/videoSitemap';

export const prerender = true;

export const GET: APIRoute = async () => {
  const xml = renderVideoSitemap(await loadVideoSitemapItems());
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};

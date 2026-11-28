import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { siteUrl } from '../../data/site';
import { ownStoryRss } from '../../lib/newsRss';

export const prerender = true;

export const GET: APIRoute = async () => {
  const stories = await getCollection('news');
  const xml = ownStoryRss(stories, {
    title: 'Bastropia stories',
    link: new URL('/news', siteUrl).toString(),
    self: new URL('/news/rss.xml', siteUrl).toString(),
    description: 'Full text of stories written by the Bastropia desk. Outside headlines are not included.',
  });
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
    },
  });
};

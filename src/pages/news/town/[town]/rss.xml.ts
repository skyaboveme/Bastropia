import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { siteUrl } from '../../../../data/site';
import { townBySlug } from '../../../../data/towns';
import { ownStoryRss } from '../../../../lib/newsRss';
import { feedTowns } from '../../../../lib/storyFeeds';

export const prerender = true;

export async function getStaticPaths() {
  const stories = await getCollection('news');
  return feedTowns(stories.map((story) => story.data.place)).map((town) => ({ params: { town: town.slug } }));
}

export const GET: APIRoute = async ({ params }) => {
  const town = townBySlug(params.town ?? '');
  const stories = await getCollection('news');
  const allowed = town && feedTowns(stories.map((story) => story.data.place)).some((item) => item.slug === town.slug);
  if (!town || !allowed) return new Response('Not found', { status: 404 });
  const local = stories.filter((story) => story.data.place === town.name);
  const xml = ownStoryRss(local, {
    title: `Bastropia stories from ${town.name}`,
    link: new URL(`/${town.slug}`, siteUrl).toString(),
    self: new URL(`/news/town/${town.slug}/rss.xml`, siteUrl).toString(),
    description: `Stories the Bastropia desk filed under ${town.name}. Outside headlines are not included.`,
  });
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
    },
  });
};

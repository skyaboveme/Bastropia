import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { storyMarkdown } from '../../lib/storyMarkdown';

export const prerender = true;

export async function getStaticPaths() {
  const stories = await getCollection('news');
  return stories.map((story) => ({ params: { id: story.id }, props: { story } }));
}

export const GET: APIRoute = ({ props }) => {
  const story = props.story as Awaited<ReturnType<typeof getCollection<'news'>>>[number];
  return new Response(storyMarkdown(story), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
    },
  });
};

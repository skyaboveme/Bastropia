import type { CollectionEntry } from 'astro:content';

export type NewsStory = CollectionEntry<'news'>;

/** Lowercase hyphenated slug. Anything else still validates, but is not used as a URL. */
export function topicSlug(value: string | undefined | null): string | null {
  const slug = (value || '').trim().toLowerCase();
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : null;
}

export function topicLabel(slug: string) {
  return slug
    .split('-')
    .map((part) => (part.length <= 2 || /\d/.test(part) ? part.toUpperCase() : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(' ');
}

export function bodyHasSources(body: string | undefined) {
  if (!body) return false;
  return /^[ \t]*(?:#{1,6}[ \t]+)?(?:\*\*)?sources\b/im.test(body);
}

export function storiesInThread(stories: NewsStory[], slug: string) {
  return stories
    .filter((story) => topicSlug(story.data.thread) === slug)
    .sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime());
}

export function threadHeading(stories: NewsStory[], slug: string) {
  const titled = stories.find((story) => topicSlug(story.data.thread) === slug && story.data.threadTitle?.trim());
  return titled?.data.threadTitle?.trim() || topicLabel(slug);
}

export function threadIndex(stories: NewsStory[]) {
  const counts = new Map<string, number>();
  for (const story of stories) {
    const slug = topicSlug(story.data.thread);
    if (!slug) continue;
    counts.set(slug, (counts.get(slug) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([slug, count]) => ({ slug, count, title: threadHeading(stories, slug) }))
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
}

/** Related topic slugs named on stories in this thread, plus any story that lists this thread. */
export function relatedTopicSlugs(stories: NewsStory[], slug: string) {
  const related = new Set<string>();
  for (const story of storiesInThread(stories, slug)) {
    for (const item of story.data.relatedThreads ?? []) {
      const next = topicSlug(item);
      if (next && next !== slug) related.add(next);
    }
  }
  return [...related].map((item) => ({ slug: item, title: threadHeading(stories, item) }));
}

export function allTopicSlugs(stories: NewsStory[]) {
  const slugs = new Set<string>();
  for (const story of stories) {
    const own = topicSlug(story.data.thread);
    if (own) slugs.add(own);
    for (const item of story.data.relatedThreads ?? []) {
      const next = topicSlug(item);
      if (next) slugs.add(next);
    }
  }
  return [...slugs];
}

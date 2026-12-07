import { getCollection } from 'astro:content';
import { authors } from '../data/authors.ts';
import eatsMaps from '../data/eatsMaps.json' with { type: 'json' };
import { publishedPartners } from '../data/partners.ts';
import { isClosedDirectorySlug } from './directoryFollow.ts';
import { allTopicSlugs } from './newsThreads.ts';
import { crawlSitemaps } from './crawlSitemap.ts';

/** Stories, section pages, and the upcoming events that are not repeat listings. */
export async function loadCrawlSitemaps() {
  const [news, guides, events, social, updates] = await Promise.all([
    getCollection('news'),
    getCollection('guides'),
    getCollection('events'),
    getCollection('social'),
    getCollection('updates'),
  ]);
  return crawlSitemaps({
    news,
    guides,
    events,
    topics: allTopicSlugs(news),
    authors,
    partners: publishedPartners,
    social,
    updates,
    eats: (eatsMaps as { slug: string; photo: string | null }[]).filter((place) => place.slug && !isClosedDirectorySlug(place.slug)),
  });
}

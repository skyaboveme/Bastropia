import { getCollection } from 'astro:content';
import { authors } from '../data/authors.ts';
import eatsMaps from '../data/eatsMaps.json' with { type: 'json' };
import { insertPartnerOfferPage, partnerOfferPath } from '../data/partnerOffer.ts';
import { publishedPartners } from '../data/partners.ts';
import { isClosedDirectorySlug } from './directoryFollow.ts';
import { allTopicSlugs } from './newsThreads.ts';
import { crawlSitemaps } from './crawlSitemap.ts';
import { listEvents } from './eventSource.ts';

/** Stories, section pages, and the upcoming events that are not repeat listings. */
export async function loadCrawlSitemaps() {
  const [news, guides, listed, social, updates] = await Promise.all([
    getCollection('news'),
    getCollection('guides'),
    listEvents(),
    getCollection('social'),
    getCollection('updates'),
  ]);
  const events = listed.events;
  const sets = crawlSitemaps({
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
  return {
    ...sets,
    pages: insertPartnerOfferPage(sets.pages, { path: partnerOfferPath, priority: '0.6' }),
  };
}

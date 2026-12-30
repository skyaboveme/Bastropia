import { getCollection } from 'astro:content';
import { authors } from '../data/authors.ts';
import eatsMaps from '../data/eatsMaps.json' with { type: 'json' };
import { insertPartnerOfferPage, partnerOfferPath } from '../data/partnerOffer.ts';
import { publishedPartners } from '../data/partners.ts';
import { isClosedDirectorySlug } from './directoryFollow.ts';
import { loadDirectoryEntries } from './directoryFeed.ts';
import { allTopicSlugs } from './newsThreads.ts';
import { crawlSitemaps } from './crawlSitemap.ts';
import { listEvents } from './eventSource.ts';
import { listingSitemapPaths } from './listingSitemap.ts';
import { indexableEatsSlugs } from './listingView.ts';

/** Stories, section pages, and the upcoming events that are not repeat listings. */
export async function loadCrawlSitemaps() {
  const [news, guides, listed, social, updates, directory] = await Promise.all([
    getCollection('news'),
    getCollection('guides'),
    listEvents(),
    getCollection('social'),
    getCollection('updates'),
    loadDirectoryEntries(),
  ]);
  const events = listed.events;
  const openEats = (eatsMaps as { slug: string; photo: string | null }[]).filter((place) => place.slug && !isClosedDirectorySlug(place.slug));
  // Auto-generated Eats rows render noindex, follow. Keep them out of the sitemap too.
  const keepEats = await indexableEatsSlugs(openEats.map((place) => place.slug));
  const sets = crawlSitemaps({
    news,
    guides,
    events,
    topics: allTopicSlugs(news),
    authors,
    partners: publishedPartners,
    social,
    updates,
    eats: openEats.filter((place) => keepEats.has(place.slug)),
    listings: listingSitemapPaths(directory),
  });
  return {
    ...sets,
    pages: insertPartnerOfferPage(sets.pages, { path: partnerOfferPath, priority: '0.6' }),
  };
}

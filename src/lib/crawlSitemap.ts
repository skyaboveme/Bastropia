import { eventCrawlMap } from './eventCrawl.ts';
import { newsArchivePaths } from './newsArchive.ts';
import { eventKey } from './time.ts';
import type { ListedEvent } from './events.ts';

export type SitemapEntry = { path: string; lastmod?: Date; priority?: string; image?: string };

/** Section pages worth a crawl. Feeds and the HTML sitemap stay off this list. */
export const pageHubs: SitemapEntry[] = [
  { path: '/', priority: '1.0' },
  { path: '/events', priority: '0.9' },
  { path: '/news', priority: '0.9' },
  { path: '/topics', priority: '0.8' },
  { path: '/topics/sh-71-and-roads', priority: '0.7' },
  { path: '/topics/fm-1209-spacex-boring', priority: '0.7' },
  { path: '/topics/property-taxes', priority: '0.7' },
  { path: '/topics/water-and-power-plants', priority: '0.7' },
  { path: '/2026', priority: '0.8' },
  { path: '/archive', priority: '0.7' },
  { path: '/guides', priority: '0.8' },
  { path: '/development', priority: '0.9' },
  { path: '/coming-to-bastrop', priority: '0.8' },
  { path: '/this-weekend', priority: '0.9' },
  { path: '/this-day', priority: '0.7' },
  { path: '/scores', priority: '0.8' },
  { path: '/results', priority: '0.8' },
  { path: '/videos', priority: '0.8' },
  { path: '/tv', priority: '0.7' },
  { path: '/spotify', priority: '0.7' },
  { path: '/weather', priority: '0.8' },
  { path: '/sky', priority: '0.7' },
  { path: '/rain', priority: '0.8' },
  { path: '/pollen', priority: '0.8' },
  { path: '/grid', priority: '0.8' },
  { path: '/drought', priority: '0.8' },
  { path: '/now', priority: '0.8' },
  { path: '/metrics', priority: '0.8' },
  { path: '/cattle', priority: '0.8' },
  { path: '/gas', priority: '0.8' },
  { path: '/lottery', priority: '0.7' },
  { path: '/movies', priority: '0.7' },
  { path: '/heb-specials', priority: '0.7' },
  { path: '/government', priority: '0.8' },
  { path: '/government/court-decisions', priority: '0.7' },
  { path: '/new-here', priority: '0.8' },
  { path: '/why-my-bastropia', priority: '0.6' },
  { path: '/bastrop-county-facts', priority: '0.8' },
  { path: '/schools', priority: '0.8' },
  { path: '/alerts', priority: '0.8' },
  { path: '/roads', priority: '0.8' },
  { path: '/traffic', priority: '0.8' },
  { path: '/phone-numbers', priority: '0.8' },
  { path: '/burn-ban', priority: '0.8' },
  { path: '/property-tax', priority: '0.8' },
  { path: '/vote', priority: '0.8' },
  { path: '/about', priority: '0.6' },
  { path: '/behind-the-scenes', priority: '0.6' },
  { path: '/viewership', priority: '0.5' },
  { path: '/staff', priority: '0.5' },
  { path: '/authors', priority: '0.4' },
  { path: '/editorial-policy', priority: '0.5' },
  { path: '/corrections-policy', priority: '0.5' },
  { path: '/corrections', priority: '0.5' },
  { path: '/corrections-log', priority: '0.4' },
  { path: '/contact', priority: '0.5' },
  { path: '/privacy', priority: '0.4' },
  { path: '/terms', priority: '0.4' },
  { path: '/accessibility', priority: '0.4' },
  { path: '/advertise', priority: '0.6' },
  { path: '/badge', priority: '0.5' },
  { path: '/newsletter', priority: '0.7' },
  { path: '/directory', priority: '0.7' },
  { path: '/claim', priority: '0.6' },
  { path: '/featured-special', priority: '0.6' },
  { path: '/eats', priority: '0.7' },
  { path: '/churches', priority: '0.8' },
  { path: '/jobs', priority: '0.8' },
  { path: '/homes', priority: '0.8' },
  { path: '/directory/submit', priority: '0.6' },
  { path: '/submit', priority: '0.6' },
  { path: '/tips', priority: '0.6' },
  { path: '/press-release', priority: '0.6' },
  { path: '/memories', priority: '0.7' },
  { path: '/memories/rules', priority: '0.5' },
  { path: '/memories/gallery', priority: '0.6' },
  { path: '/bastrop', priority: '0.8' },
  { path: '/elgin', priority: '0.8' },
  { path: '/smithville', priority: '0.8' },
  { path: '/cedar-creek', priority: '0.8' },
  { path: '/mcdade', priority: '0.8' },
  { path: '/paige', priority: '0.8' },
  { path: '/rosanky', priority: '0.8' },
  { path: '/red-rock', priority: '0.8' },
  { path: '/wyldwood', priority: '0.8' },
  { path: '/dale', priority: '0.8' },
  { path: '/camp-swift', priority: '0.8' },
];

type Story = { id: string; data: { updated?: Date; pubDate: Date; image?: string } };
type Guide = { id: string; data: { updated: Date; heroImage?: string } };
type Dated = { id: string; data: { pubDate: Date } };

export type CrawlCollections = {
  news: Story[];
  guides: Guide[];
  events: ListedEvent[];
  topics: string[];
  authors: { slug: string }[];
  partners: { vanity: string; hero?: { src?: string } }[];
  social: Dated[];
  updates: Dated[];
  eats?: { slug: string; photo?: string | null }[];
  listings?: string[];
  now?: Date;
};

export type CrawlSitemaps = {
  stories: SitemapEntry[];
  pages: SitemapEntry[];
  events: SitemapEntry[];
};

function unique(entries: SitemapEntry[]) {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.path)) return false;
    seen.add(entry.path);
    return true;
  });
}

/** Today in America/Chicago, at UTC noon so stamp() prints that same day. */
function chicagoToday(now: Date) {
  return new Date(`${eventKey(now)}T12:00:00Z`);
}

/** Sitemap lastmod never runs past today in America/Chicago. */
export function capLastmod(date: Date | undefined, now: Date) {
  if (!date || Number.isNaN(date.getTime())) return undefined;
  return stamp(date) > eventKey(now) ? chicagoToday(now) : date;
}

/** Last edit, then first post, then the build date. Never the event's own start date. */
export function eventLastmod(event: ListedEvent, now: Date) {
  const data = event.data as { updated?: Date; published?: Date };
  return capLastmod(data.updated ?? data.published ?? chicagoToday(now), now);
}

function newest(dates: Date[]) {
  return dates.reduce<Date | undefined>((latest, date) => (!latest || date > latest ? date : latest), undefined);
}

/** Stories, section pages, and upcoming events that are not repeats of the same listing. */
export function crawlSitemaps(input: CrawlCollections): CrawlSitemaps {
  const now = input.now ?? new Date();
  const crawl = eventCrawlMap(input.events, now);
  const stories = input.news.map((story) => ({
    path: `/news/${story.id}`,
    lastmod: story.data.updated ?? story.data.pubDate,
    priority: '0.7',
    image: story.data.image,
  }));
  const guides = input.guides.map((guide) => ({
    path: `/guides/${guide.id}`,
    lastmod: guide.data.updated,
    priority: '0.8',
    image: guide.data.heroImage,
  }));
  const events = input.events.flatMap((event) => {
    const decision = crawl.get(event.id);
    if (!decision?.indexable) return [];
    return [{ path: decision.path, lastmod: eventLastmod(event, now), priority: '0.6', image: event.data.image }];
  });
  const pages = unique([
    ...pageHubs,
    ...newsArchivePaths(input.news.length).map((path) => ({ path, priority: '0.5' })),
    ...input.partners.map((partner) => ({
      path: `/${partner.vanity}`,
      priority: '0.7',
      image: partner.hero?.src,
    })),
    ...input.authors.map((author) => ({ path: `/authors/${author.slug}`, priority: '0.4' })),
    { path: '/news/topics', priority: '0.5' },
    ...input.topics.map((slug) => ({ path: `/news/topic/${slug}`, priority: '0.5' })),
    ...guides.map(({ path, lastmod, priority }) => ({ path, lastmod, priority })),
    ...(input.eats ?? []).filter((place) => place.slug).map((place) => ({
      path: `/eats/${place.slug.toLowerCase()}`,
      priority: '0.6',
      image: place.photo ? `/images/eats/maps/${place.photo}` : undefined,
    })),
    ...(input.listings ?? []).filter((path) => path.startsWith('/')).map((path) => ({
      path,
      priority: '0.6',
    })),
    ...input.social.map((item) => ({ path: `/social/${item.id}`, lastmod: item.data.pubDate, priority: '0.5' })),
    ...input.updates.map((item) => ({ path: `/government/${item.id}`, lastmod: item.data.pubDate, priority: '0.7' })),
  ]);
  const home = newest(input.news.map((story) => story.data.updated ?? story.data.pubDate));
  if (home && pages[0]?.path === '/') pages[0] = { ...pages[0], lastmod: home };
  const capped = (entries: SitemapEntry[]) => entries.map((entry) => (entry.lastmod ? { ...entry, lastmod: capLastmod(entry.lastmod, now) } : entry));
  return { stories: capped(stories), pages: capped(pages), events: capped(events) };
}

export function xmlEscape(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function stamp(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function renderUrlset(entries: SitemapEntry[], siteUrl: string) {
  const rows = entries.map((entry) => {
    const loc = xmlEscape(new URL(entry.path, siteUrl).toString());
    const when = entry.lastmod ? `\n    <lastmod>${stamp(entry.lastmod)}</lastmod>` : '';
    const rank = entry.priority ? `\n    <priority>${entry.priority}</priority>` : '';
    const image =
      entry.image && (entry.image.startsWith('/') || entry.image.startsWith('http'))
        ? `\n    <image:image>\n      <image:loc>${xmlEscape(new URL(entry.image, siteUrl).toString())}</image:loc>\n    </image:image>`
        : '';
    return `  <url>\n    <loc>${loc}</loc>${when}${rank}${image}\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="${siteUrl}/sitemap.xsl"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${rows.join('\n')}
</urlset>
`;
}

export function renderSitemapIndex(items: { loc: string; lastmod?: Date }[], siteUrl: string) {
  const rows = items.map((item) => {
    const when = item.lastmod ? `\n    <lastmod>${stamp(item.lastmod)}</lastmod>` : '';
    return `  <sitemap>\n    <loc>${xmlEscape(item.loc)}</loc>${when}\n  </sitemap>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="${siteUrl}/sitemap.xsl"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows.join('\n')}
</sitemapindex>
`;
}

export function indexLastmod(entries: SitemapEntry[]) {
  return newest(entries.flatMap((entry) => (entry.lastmod ? [entry.lastmod] : [])));
}

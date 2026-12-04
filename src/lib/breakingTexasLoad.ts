import {
  BREAKING_USER_AGENT,
  parseNwsAlerts,
  parseRssItems,
  selectBreaking,
  type BreakingCandidate,
  type BreakingStory,
} from './breakingTexas.ts';

const FEED_TIMEOUT_MS = 4000;

export const breakingFeeds: { outlet: string; url: string; kind: 'rss' | 'nws' }[] = [
  { outlet: 'National Weather Service', url: 'https://api.weather.gov/alerts/active?area=TX', kind: 'nws' },
  { outlet: 'The Texas Tribune', url: 'https://www.texastribune.org/feed/', kind: 'rss' },
  { outlet: 'KXAN', url: 'https://www.kxan.com/news/texas/feed/', kind: 'rss' },
  { outlet: 'KUT', url: 'https://www.kut.org/kut-rss-feed-all-content.rss', kind: 'rss' },
  { outlet: 'KPRC', url: 'https://www.click2houston.com/arc/outboundfeeds/rss/category/news/local/?outputType=xml', kind: 'rss' },
  { outlet: 'KSAT', url: 'https://www.ksat.com/arc/outboundfeeds/rss/category/news/local/?outputType=xml', kind: 'rss' },
  { outlet: 'Office of the Texas Governor', url: 'https://gov.texas.gov/news/rss', kind: 'rss' },
  { outlet: 'Texas DPS', url: 'https://www.dps.texas.gov/rss/dps-news.xml', kind: 'rss' },
];

async function readFeed(feed: (typeof breakingFeeds)[number], fetchImpl: typeof fetch): Promise<BreakingCandidate[]> {
  try {
    const response = await fetchImpl(feed.url, {
      headers: {
        accept: feed.kind === 'nws' ? 'application/geo+json' : 'application/rss+xml, application/xml, text/xml',
        'user-agent': BREAKING_USER_AGENT,
      },
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    });
    if (!response.ok) return [];
    if (feed.kind === 'nws') return parseNwsAlerts(await response.json());
    return parseRssItems(await response.text(), feed.outlet, feed.url);
  } catch {
    return [];
  }
}

export async function loadBreakingTexas(now = Date.now(), fetchImpl: typeof fetch = fetch): Promise<BreakingStory[]> {
  const batches = await Promise.all(breakingFeeds.map((feed) => readFeed(feed, fetchImpl)));
  return selectBreaking(batches.flat(), now);
}

import {
  BREAKING_USER_AGENT,
  parseNwsAlerts,
  parseRssItems,
  selectBreaking,
  type BreakingCandidate,
  type BreakingStory,
} from './breakingTexas.ts';

const FEED_TIMEOUT_MS = 4000;

/** Exact URLs from the Dec. 4 feed report. Tegna stations stay off until Steve approves them. */
/** `breaking: true` marks a feed whose items are already immediate alerts. General news feeds stay on the keyword list. */
export const breakingFeeds: { outlet: string; url: string; kind: 'rss' | 'nws'; breaking?: boolean }[] = [
  { outlet: 'National Weather Service', url: 'https://api.weather.gov/alerts/active?area=TX', kind: 'nws' },
  { outlet: 'The Texas Tribune', url: 'https://feeds.texastribune.org/feeds/main/', kind: 'rss' },
  { outlet: 'KXAN', url: 'https://www.kxan.com/feed/', kind: 'rss' },
  { outlet: 'KUT', url: 'https://www.kut.org/kut-rss-feed-all-content.rss', kind: 'rss' },
  { outlet: 'KPRC', url: 'https://www.click2houston.com/arc/outboundfeeds/rss/category/news/local/?outputType=xml&size=10', kind: 'rss' },
  { outlet: 'KSAT', url: 'https://www.ksat.com/arc/outboundfeeds/rss/category/news/local/?outputType=xml&size=10', kind: 'rss' },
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
    const items = feed.kind === 'nws' ? parseNwsAlerts(await response.json()) : parseRssItems(await response.text(), feed.outlet, feed.url);
    if (!feed.breaking) return items;
    return items.map((item) => ({ ...item, breakingFeed: true }));
  } catch {
    return [];
  }
}

/** Tribune <link> values are click trackers. Send readers to the story URL. */
async function unwrapTribune(url: string, fetchImpl: typeof fetch) {
  if (!url.includes('://feeds.texastribune.org/link/')) return url;
  try {
    const response = await fetchImpl(url, {
      redirect: 'manual',
      headers: { 'user-agent': BREAKING_USER_AGENT },
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    });
    const location = response.headers.get('location') || '';
    if (location.startsWith('https://www.texastribune.org/')) return location;
  } catch {
    /* keep the tracker if the redirect does not answer */
  }
  return url;
}

export async function loadBreakingTexas(now = Date.now(), fetchImpl: typeof fetch = fetch): Promise<BreakingStory[]> {
  const batches = await Promise.all(breakingFeeds.map((feed) => readFeed(feed, fetchImpl)));
  const picked = selectBreaking(batches.flat(), now);
  return Promise.all(picked.map(async (story) => ({ ...story, url: await unwrapTribune(story.url, fetchImpl) })));
}

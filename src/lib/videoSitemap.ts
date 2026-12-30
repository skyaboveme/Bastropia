import { isVideoId, videoEmbed, decodeXml, isShortEntry, selectFullEdition, CHANNEL_FEED_URL, type FeedEntry } from './dailyVideoFeed.ts';
import { xmlEscape } from './crawlSitemap.ts';
import { siteUrl } from '../data/site.ts';
import { thumbnail } from '../data/videos.ts';
import { homeStoryVideos } from './homeStoryVideos.ts';

export type VideoSitemapItem = {
  pagePath: string;
  title: string;
  description: string;
  thumbnail: string;
  publicationDate: Date;
  youtubeId?: string;
  contentUrl?: string;
  durationSeconds?: number;
};

export type ChannelSitemapEntry = {
  videoId: string;
  title: string;
  description: string;
  thumbnail: string;
  published: string;
  link: string;
};

export type StoryVideoRef = {
  id: string;
  youtube?: string;
};

/** Channel uploads that should stay out of the public video sitemap. */
export const EXCLUDED_SITEMAP_VIDEO_IDS = new Set(['bEjVzkcaWQ8']);

const MAX_FEED_BYTES = 500_000;
const USER_AGENT = 'Mozilla/5.0 (compatible; Bastropia/1.0; +https://bastropia.com)';

function absolute(path: string) {
  return new URL(path, siteUrl).toString();
}

function iso(date: Date) {
  return date.toISOString();
}

function videoKey(item: VideoSitemapItem) {
  if (item.youtubeId && isVideoId(item.youtubeId)) return `yt:${item.youtubeId}`;
  if (item.contentUrl) return `file:${item.contentUrl}`;
  return '';
}

function isComplete(item: VideoSitemapItem) {
  if (!item.title.trim() || !item.description.trim() || !item.thumbnail.trim()) return false;
  if (Number.isNaN(item.publicationDate.getTime())) return false;
  return Boolean((item.youtubeId && isVideoId(item.youtubeId)) || item.contentUrl);
}

function tagText(block: string, tag: string) {
  const match = block.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([\\s\\S]*?))</${tag}>`));
  return decodeXml((match?.[1] ?? match?.[2] ?? '').trim());
}

function entryLink(block: string) {
  const tags = [...block.matchAll(/<link\b[^>]*>/g)].map((match) => match[0]);
  const tag = tags.find((item) => /\brel="alternate"/.test(item)) ?? tags[0];
  if (!tag) return '';
  const href = tag.match(/\bhref="([^"]*)"/)?.[1] ?? '';
  return decodeXml(href);
}

function mediaThumbnail(block: string, videoId: string) {
  const href = block.match(/<media:thumbnail\b[^>]*\burl="([^"]+)"/)?.[1] ?? '';
  return decodeXml(href) || thumbnail(videoId, 'hqdefault');
}

function asFeedEntry(entry: ChannelSitemapEntry): FeedEntry {
  return {
    videoId: entry.videoId,
    title: entry.title,
    published: entry.published,
    link: entry.link,
  };
}

/** Newest first. Entries without an 11-character video id are dropped. */
export function parseChannelSitemapEntries(xml: string): ChannelSitemapEntry[] {
  const entries: ChannelSitemapEntry[] = [];
  for (const match of xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/g)) {
    const block = match[1];
    const videoId = tagText(block, 'yt:videoId');
    if (!isVideoId(videoId)) continue;
    const title = tagText(block, 'title') || tagText(block, 'media:title');
    const description = tagText(block, 'media:description') || title;
    entries.push({
      videoId,
      title,
      description,
      thumbnail: mediaThumbnail(block, videoId),
      published: tagText(block, 'published'),
      link: entryLink(block),
    });
  }
  return entries.sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
}

function storyPathFor(videoId: string, stories: StoryVideoRef[]) {
  const story = stories.find((row) => row.youtube === videoId);
  return story ? `/news/${story.id}` : '';
}

function playablePagePath(entry: ChannelSitemapEntry, homeIds: Set<string>, stories: StoryVideoRef[]) {
  const storyPath = storyPathFor(entry.videoId, stories);
  if (storyPath) return storyPath;
  if (homeIds.has(entry.videoId)) return '/';
  if (!isShortEntry(asFeedEntry(entry))) return '/videos';
  return '/tv';
}

/**
 * Add channel uploads that are not already listed. Each new video is attached
 * to a page that actually plays it: a matching story, the homepage player,
 * /videos for a full Daily edition, or /tv for a remaining Short.
 */
export function mergeChannelVideos(
  items: VideoSitemapItem[],
  channel: ChannelSitemapEntry[],
  stories: StoryVideoRef[] = [],
): VideoSitemapItem[] {
  const seen = new Set(items.map((item) => item.youtubeId).filter((id): id is string => Boolean(id)));
  const feed = channel.map(asFeedEntry);
  const featuredEntry = selectFullEdition(feed);
  const featured = featuredEntry
    ? {
        videoId: featuredEntry.videoId,
        title: featuredEntry.title,
        published: featuredEntry.published,
        checkedAt: featuredEntry.published,
      }
    : null;
  const storyIds = stories.map((story) => story.youtube ?? '').filter((id) => isVideoId(id));
  const homeIds = new Set(
    homeStoryVideos({ feed, saved: [], featured, storyIds }).map((video) => video.videoId),
  );

  const merged = [...items];
  for (const entry of channel) {
    if (!isVideoId(entry.videoId) || EXCLUDED_SITEMAP_VIDEO_IDS.has(entry.videoId) || seen.has(entry.videoId)) continue;
    const published = new Date(entry.published);
    const title = entry.title.trim();
    const description = entry.description.trim() || title;
    const thumb = entry.thumbnail.trim() || thumbnail(entry.videoId, 'hqdefault');
    if (!title || !description || !thumb || Number.isNaN(published.getTime())) continue;
    seen.add(entry.videoId);
    merged.push({
      pagePath: playablePagePath(entry, homeIds, stories),
      title,
      description,
      thumbnail: thumb,
      publicationDate: published,
      youtubeId: entry.videoId,
    });
  }
  return merged.sort((a, b) => b.publicationDate.getTime() - a.publicationDate.getTime());
}

/** Channel RSS for the sitemap. Timeouts, HTTP errors, and parse failures return an empty list. */
export async function readChannelSitemapFeed(fetchImpl: typeof fetch = fetch): Promise<ChannelSitemapEntry[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetchImpl(CHANNEL_FEED_URL, {
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        'user-agent': USER_AGENT,
        accept: 'application/atom+xml, application/xml, text/xml',
      },
    });
    if (!response.ok) return [];
    const advertised = Number(response.headers.get('content-length') || 0);
    if (advertised > MAX_FEED_BYTES) return [];
    const xml = await response.text();
    if (xml.length > MAX_FEED_BYTES) return [];
    return parseChannelSitemapEntries(xml);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function renderVideo(item: VideoSitemapItem) {
  const thumb = xmlEscape(item.thumbnail.startsWith('http') ? item.thumbnail : absolute(item.thumbnail));
  const player = item.youtubeId && isVideoId(item.youtubeId) ? xmlEscape(videoEmbed(item.youtubeId)) : '';
  const content = item.contentUrl ? xmlEscape(item.contentUrl) : '';
  const duration =
    item.durationSeconds && item.durationSeconds > 0 ? `\n      <video:duration>${Math.round(item.durationSeconds)}</video:duration>` : '';
  return `    <video:video>
      <video:thumbnail_loc>${thumb}</video:thumbnail_loc>
      <video:title>${xmlEscape(item.title.trim())}</video:title>
      <video:description>${xmlEscape(item.description.trim())}</video:description>
      ${content ? `<video:content_loc>${content}</video:content_loc>` : ''}
      ${player ? `<video:player_loc>${player}</video:player_loc>` : ''}
      ${duration}
      <video:publication_date>${iso(item.publicationDate)}</video:publication_date>
      <video:family_friendly>yes</video:family_friendly>
    </video:video>`;
}

/** Google video sitemap. Each page URL appears once, with every playable video nested inside it. */
export function renderVideoSitemap(items: VideoSitemapItem[]) {
  const groups = new Map<string, VideoSitemapItem[]>();
  const seenOnPage = new Map<string, Set<string>>();

  for (const item of items) {
    if (!isComplete(item)) continue;
    const loc = absolute(item.pagePath);
    const key = videoKey(item);
    if (!key) continue;
    const seen = seenOnPage.get(loc) ?? new Set<string>();
    if (seen.has(key)) continue;
    seen.add(key);
    seenOnPage.set(loc, seen);
    const group = groups.get(loc) ?? [];
    group.push(item);
    groups.set(loc, group);
  }

  const rows = [...groups.entries()].map(([loc, videos]) => {
    return `  <url>
    <loc>${xmlEscape(loc)}</loc>
${videos.map(renderVideo).join('\n')}
  </url>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${rows.join('\n')}
</urlset>
`;
}

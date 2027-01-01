/**
 * Homepage Daily player picker. Newest videos first: full Dailies, Evening
 * Editions, story Reels, and Small Towns Shorts. A Daily and its own Short
 * are not listed together. News articles, the TV seed, KV, and the live RSS
 * are merged so older stories do not fall off the 15-item feed.
 */
import seedFile from '../data/tvYoutubeSeed.json' with { type: 'json' };
import { thumbnail } from '../data/videos.ts';
import { isEveningEditionTitle } from './dailyEdition.ts';
import {
  fetchChannelFeed,
  isShortEntry,
  isVideoId,
  UPLOADS_PLAYLIST_ID,
  type DailyVideoRecord,
  type FeedEntry,
} from './dailyVideoFeed.ts';

const FEED_TTL_MS = 5 * 60 * 1000;
const PLAYLIST_BROWSE_URL = 'https://www.youtube.com/youtubei/v1/browse?prettyPrint=false';
const MAX_PLAYLIST_BYTES = 2_000_000;
const PLAYLIST_USER_AGENT = 'Mozilla/5.0 (compatible; Bastropia/1.0; +https://bastropia.com)';
const AGO_UNITS: { pattern: RegExp; minutes: number }[] = [
  { pattern: /^(\d+)\s*(?:seconds?|s)\b/i, minutes: 1 / 60 },
  { pattern: /^(\d+)\s*(?:minutes?|min|m)\b/i, minutes: 1 },
  { pattern: /^(\d+)\s*(?:hours?|h)\b/i, minutes: 60 },
  { pattern: /^(\d+)\s*(?:days?|d)\b/i, minutes: 1440 },
  { pattern: /^(\d+)\s*(?:weeks?|w)\b/i, minutes: 10080 },
  { pattern: /^(\d+)\s*(?:months?|mo)\b/i, minutes: 43200 },
  { pattern: /^(\d+)\s*(?:years?|y)\b/i, minutes: 525600 },
];
const SMALL_TOWNS = /small towns of bastrop county/i;
const DAILY_RECAP = /(?:bastropia daily in 30 seconds|week ahead in bastrop county)/i;
const DAILY_SHOW = /bastropia daily/i;

function isDailyShowTitle(title: string) {
  return DAILY_SHOW.test(title) || isEveningEditionTitle(title);
}

export type HomeStoryKind = 'daily' | 'story' | 'town';

export type HomeStoryVideo = {
  videoId: string;
  title: string;
  shortTitle: string;
  published: string;
  short: boolean;
  daily: boolean;
  kind: HomeStoryKind;
  thumb: string;
};

export type StoryNewsInput = {
  id: string;
  title: string;
  pubDate: string | Date;
  video?: {
    youtube?: string;
    title?: string;
    mp4?: string;
    src?: string;
  } | null;
};

type SeedVideo = {
  videoId: string;
  title: string;
  published: string;
  isShort?: boolean;
};

let feedCache: { at: number; entries: FeedEntry[] } | null = null;

function publishedTime(value: string) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : 0;
}

function stamp(value: string | Date) {
  return value instanceof Date ? value.toISOString() : value;
}

function clip(videoId: string, title: string, published: string, short: boolean): FeedEntry {
  return {
    videoId,
    title,
    published,
    link: short ? `https://www.youtube.com/shorts/${videoId}` : `https://www.youtube.com/watch?v=${videoId}`,
  };
}

/** Drop the Shorts hashtag so the picker can show a readable title. */
export function shortStoryTitle(title: string) {
  return title.replace(/(?:^|\s)#shorts\b/gi, ' ').replace(/\s+/g, ' ').trim();
}

function titleKey(title: string) {
  return shortStoryTitle(title)
    .replace(/\s*\|\s*Bastropia Daily\s*$/i, '')
    .replace(/^Bastropia Daily:\s*/i, '')
    .toLowerCase();
}

const TITLE_STOP = new Set(['a', 'an', 'the', 'is', 'to', 'of', 'in', 'on', 'for', 'and', 'at']);

function titleTokens(title: string) {
  return titleKey(title)
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((word) => word && !TITLE_STOP.has(word));
}

function titlesMatch(left: string, right: string) {
  if (titleKey(left) === titleKey(right)) return true;
  const a = titleTokens(left);
  const b = new Set(titleTokens(right));
  if (!a.length || !b.size) return false;
  const hit = a.filter((word) => b.has(word)).length;
  return hit / Math.min(a.length, b.size) >= 0.8;
}

/** Card title: no #Shorts, shorter Daily and Small Towns labels. */
export function displayStoryTitle(title: string, kind: HomeStoryKind) {
  const clean = shortStoryTitle(title);
  if (kind === 'town') {
    return clean.replace(/:\s*Small Towns of Bastrop County$/i, '').trim() || clean;
  }
  if (kind === 'daily') {
    return clean.replace(/^Bastropia Daily:\s*/i, '').replace(/\s*\|\s*Bastropia Daily$/i, '').trim() || clean;
  }
  return clean;
}

export function homeStoryThumb(videoId: string, short: boolean) {
  return short ? `https://i.ytimg.com/vi/${videoId}/oardefault.jpg` : thumbnail(videoId, 'hqdefault');
}

export function isSmallTownShort(entry: Pick<FeedEntry, 'title'>) {
  return SMALL_TOWNS.test(entry.title);
}

export function isDailyRecapShort(entry: FeedEntry, dailyTitles: string[] = []) {
  if (!isShortEntry(entry) && !/#shorts\b/i.test(entry.title)) return false;
  if (DAILY_RECAP.test(entry.title)) return true;
  if (isDailyShowTitle(entry.title) && isShortEntry(entry)) return true;
  return dailyTitles.some((title) => titlesMatch(entry.title, title));
}

export function storyClipsFromNews(stories: StoryNewsInput[]): FeedEntry[] {
  const clips: FeedEntry[] = [];
  const seen = new Set<string>();
  for (const story of stories) {
    const videoId = story.video?.youtube?.trim() ?? '';
    if (!isVideoId(videoId) || seen.has(videoId)) continue;
    seen.add(videoId);
    clips.push(
      clip(videoId, story.video?.title?.trim() || story.title, stamp(story.pubDate), true),
    );
  }
  return clips;
}

export function seedStoryClips(videos: SeedVideo[] = seedFile.videos as SeedVideo[]): FeedEntry[] {
  return videos
    .filter((video) => isVideoId(video.videoId))
    .map((video) => clip(video.videoId, video.title, video.published, Boolean(video.isShort)));
}

/** Later lists fill gaps; the first copy of an id wins so live RSS titles stay current. */
export function mergeStoryClips(...groups: FeedEntry[][]): FeedEntry[] {
  const merged: FeedEntry[] = [];
  const index = new Map<string, number>();
  for (const group of groups) {
    for (const entry of group) {
      if (!isVideoId(entry.videoId)) continue;
      const existingAt = index.get(entry.videoId);
      if (existingAt === undefined) {
        index.set(entry.videoId, merged.length);
        merged.push(entry);
        continue;
      }
      const existing = merged[existingAt]!;
      if (!publishedTime(existing.published) && publishedTime(entry.published)) {
        merged[existingAt] = { ...existing, published: entry.published };
      }
    }
  }
  return merged;
}

function storyItem(entry: FeedEntry, kind: HomeStoryKind): HomeStoryVideo {
  const short = kind !== 'daily' && (isShortEntry(entry) || /#shorts\b/i.test(entry.title) || kind === 'story' || kind === 'town');
  const clean = entry.title.trim() || (kind === 'daily' ? 'Bastropia Daily' : 'Bastropia story');
  return {
    videoId: entry.videoId,
    title: clean,
    shortTitle: displayStoryTitle(clean, kind) || clean,
    published: entry.published,
    short: kind === 'daily' ? false : short,
    daily: kind === 'daily',
    kind,
    thumb: homeStoryThumb(entry.videoId, kind !== 'daily'),
  };
}

function dailyTitlesFrom(clips: FeedEntry[], featured: DailyVideoRecord | null) {
  const titles = clips
    .filter((entry) => isDailyShowTitle(entry.title) && !isShortEntry(entry))
    .map((entry) => entry.title);
  if (featured?.title) titles.push(featured.title);
  return titles;
}

function kindOf(entry: FeedEntry, storyIds: Set<string>, dailyTitles: string[]): HomeStoryKind | null {
  if (storyIds.has(entry.videoId)) return 'story';
  if (isSmallTownShort(entry)) return 'town';
  if (isDailyRecapShort(entry, dailyTitles)) return null;
  if (!isShortEntry(entry) && isDailyShowTitle(entry.title)) return 'daily';
  if (isShortEntry(entry) || /#shorts\b/i.test(entry.title)) return 'story';
  return null;
}

function dropDuplicateDailyShorts(items: HomeStoryVideo[]) {
  const dailyTitles = items.filter((item) => item.kind === 'daily').map((item) => item.title);
  return items.filter((item) => {
    if (item.kind === 'daily' || !item.short) return true;
    return !isDailyRecapShort(
      clip(item.videoId, item.title, item.published, true),
      dailyTitles,
    );
  });
}

/**
 * Newest videos first, including full Dailies and Evening Editions.
 * A missing feed still returns the saved Daily and any persisted stories.
 */
export function homeStoryVideos({
  feed,
  saved = [],
  featured,
  storyIds = [],
}: {
  feed: FeedEntry[];
  saved?: FeedEntry[];
  featured: DailyVideoRecord | null;
  storyIds?: string[];
}): HomeStoryVideo[] {
  const clips = mergeStoryClips(feed, saved);
  const ids = new Set(storyIds.filter((id) => isVideoId(id)));
  const dailyTitles = dailyTitlesFrom(clips, featured);
  const items: HomeStoryVideo[] = [];
  const seen = new Set<string>();

  if (featured && isVideoId(featured.videoId)) {
    seen.add(featured.videoId);
    items.push(
      storyItem(
        clip(featured.videoId, featured.title, featured.published, false),
        'daily',
      ),
    );
  }

  for (const entry of clips) {
    if (seen.has(entry.videoId)) continue;
    const kind = kindOf(entry, ids, dailyTitles);
    if (!kind) continue;
    seen.add(entry.videoId);
    items.push(storyItem(entry, kind));
  }

  return dropDuplicateDailyShorts(items).sort(
    (a, b) => publishedTime(b.published) - publishedTime(a.published),
  );
}

function agoMinutes(when: string) {
  const text = when.trim().replace(/^(?:streamed|premiered)\s+/i, '');
  for (const unit of AGO_UNITS) {
    const match = text.match(unit.pattern);
    if (!match) continue;
    return Number(match[1]) * unit.minutes;
  }
  return Number.NaN;
}

function lockupAgo(lockup: Record<string, unknown>) {
  const metadata = lockup.metadata;
  if (!metadata || typeof metadata !== 'object') return '';
  const view = (metadata as Record<string, unknown>).lockupMetadataViewModel;
  if (!view || typeof view !== 'object') return '';
  const nested = (view as Record<string, unknown>).metadata;
  if (!nested || typeof nested !== 'object') return '';
  const rows = (nested as Record<string, unknown>).contentMetadataViewModel;
  if (!rows || typeof rows !== 'object') return '';
  const metadataRows = (rows as Record<string, unknown>).metadataRows;
  if (!Array.isArray(metadataRows)) return '';
  for (const row of metadataRows) {
    if (!row || typeof row !== 'object') continue;
    const parts = (row as Record<string, unknown>).metadataParts;
    if (!Array.isArray(parts)) continue;
    for (const part of parts) {
      if (!part || typeof part !== 'object') continue;
      const text = (part as Record<string, unknown>).text;
      const content = text && typeof text === 'object' ? (text as Record<string, unknown>).content : '';
      if (typeof content === 'string' && /\bago\b/i.test(content)) return content;
    }
  }
  return '';
}

function lockupTitle(lockup: Record<string, unknown>) {
  const metadata = lockup.metadata;
  if (!metadata || typeof metadata !== 'object') return '';
  const view = (metadata as Record<string, unknown>).lockupMetadataViewModel;
  if (!view || typeof view !== 'object') return '';
  const title = (view as Record<string, unknown>).title;
  if (!title || typeof title !== 'object') return '';
  const content = (title as Record<string, unknown>).content;
  return typeof content === 'string' ? content : '';
}

/** Uploads playlist items beyond the 15-video RSS window. Relative times keep newest-first order. */
export function parseUploadsPlaylist(payload: unknown, now = Date.now()): FeedEntry[] {
  const found: FeedEntry[] = [];
  const seen = new Set<string>();

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const record = node as Record<string, unknown>;
    const lockup = record.lockupViewModel;
    if (lockup && typeof lockup === 'object') {
      const view = lockup as Record<string, unknown>;
      const videoId = typeof view.contentId === 'string' ? view.contentId : '';
      if (isVideoId(videoId) && !seen.has(videoId)) {
        seen.add(videoId);
        const title = lockupTitle(view);
        const short = /(?:^|\s)#shorts\b/i.test(title);
        const age = agoMinutes(lockupAgo(view));
        const published = Number.isFinite(age)
          ? new Date(now - age * 60_000 - found.length * 1000).toISOString()
          : '';
        found.push(clip(videoId, title, published, short));
      }
    }
    for (const value of Object.values(record)) walk(value);
  };

  walk(payload);
  return found;
}

async function readBoundedJson(response: Response, max = MAX_PLAYLIST_BYTES) {
  const advertised = Number(response.headers.get('content-length') || 0);
  if (advertised > max) throw new Error('playlist too large');
  const text = await response.text();
  if (text.length > max) throw new Error('playlist too large');
  return JSON.parse(text) as unknown;
}

/** Longer uploads list so videos that fell off the 15-item RSS still appear. */
export async function fetchUploadsPlaylist(
  fetchImpl: typeof fetch = fetch,
  now = Date.now(),
): Promise<FeedEntry[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetchImpl(PLAYLIST_BROWSE_URL, {
      method: 'POST',
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        'content-type': 'application/json',
        'user-agent': PLAYLIST_USER_AGENT,
        accept: 'application/json',
      },
      body: JSON.stringify({
        context: { client: { clientName: 'WEB', clientVersion: '2.20241201.00.00', hl: 'en', gl: 'US' } },
        browseId: `VL${UPLOADS_PLAYLIST_ID}`,
      }),
    });
    if (!response.ok) throw new Error(`playlist status ${response.status}`);
    return parseUploadsPlaylist(await readBoundedJson(response), now);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * RSS dates win. Playlist-only videos keep playlist order so a rough
 * "3 days ago" stamp cannot jump ahead of a dated neighbor.
 */
export function mergeChannelUploads(rss: FeedEntry[], playlist: FeedEntry[]): FeedEntry[] {
  if (!playlist.length) return rss;
  const live = new Map(rss.map((entry) => [entry.videoId, entry]));
  const seen = new Set<string>();
  const ordered: FeedEntry[] = [];
  let previous = Number.POSITIVE_INFINITY;

  for (const entry of playlist) {
    const current = live.get(entry.videoId) ?? entry;
    seen.add(current.videoId);
    if (live.has(current.videoId)) {
      ordered.push(current);
      const time = publishedTime(current.published);
      if (time) previous = time;
      continue;
    }
    let time = publishedTime(current.published);
    if (!time) time = Number.isFinite(previous) ? previous - 60_000 : Date.now();
    if (time >= previous) time = previous - 1000;
    previous = time;
    ordered.push({ ...current, published: new Date(time).toISOString() });
  }

  for (const entry of rss) {
    if (!seen.has(entry.videoId)) ordered.push(entry);
  }
  return ordered;
}

/** Channel feed for the homepage picker. A failed read keeps the last good list. */
export async function loadHomeStoryFeed(fetchImpl: typeof fetch = fetch): Promise<FeedEntry[]> {
  if (feedCache && Date.now() - feedCache.at < FEED_TTL_MS) return feedCache.entries;
  const [rss, playlist] = await Promise.all([
    fetchChannelFeed(fetchImpl).catch((error) => {
      console.error('home story feed failed', error);
      return [] as FeedEntry[];
    }),
    fetchUploadsPlaylist(fetchImpl).catch((error) => {
      console.error('home story playlist failed', error);
      return [] as FeedEntry[];
    }),
  ]);
  const entries = mergeChannelUploads(rss, playlist);
  if (entries.length) {
    feedCache = { at: Date.now(), entries };
    return entries;
  }
  return feedCache?.entries ?? [];
}

export function archiveStoryClips(
  feed: FeedEntry[],
  saved: FeedEntry[],
  featured: DailyVideoRecord | null,
  storyIds: string[],
) {
  const clips = mergeStoryClips(feed, saved);
  const ids = new Set(storyIds.filter((id) => isVideoId(id)));
  const dailyTitles = dailyTitlesFrom(clips, featured);
  return clips.filter((entry) => {
    const kind = kindOf(entry, ids, dailyTitles);
    return kind === 'story' || kind === 'town' || kind === 'daily';
  });
}

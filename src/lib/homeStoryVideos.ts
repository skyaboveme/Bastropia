/**
 * Homepage Daily player picker. Daily stays first, then every site story
 * video, then Small Towns Shorts. News articles, the TV seed, KV, and the
 * live RSS are merged so older stories do not fall off the 15-item feed.
 */
import seedFile from '../data/tvYoutubeSeed.json' with { type: 'json' };
import { thumbnail } from '../data/videos.ts';
import { isEveningEditionTitle } from './dailyEdition.ts';
import {
  fetchChannelFeed,
  isShortEntry,
  isVideoId,
  type DailyVideoRecord,
  type FeedEntry,
} from './dailyVideoFeed.ts';

const FEED_TTL_MS = 5 * 60 * 1000;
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
  const seen = new Set<string>();
  for (const group of groups) {
    for (const entry of group) {
      if (!isVideoId(entry.videoId) || seen.has(entry.videoId)) continue;
      seen.add(entry.videoId);
      merged.push(entry);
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
  if (!isShortEntry(entry) && isDailyShowTitle(entry.title)) return null;
  if (isShortEntry(entry) || /#shorts\b/i.test(entry.title)) return 'story';
  return null;
}

/**
 * Daily first, then every story newest first, then Small Towns Shorts.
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
  const stories: HomeStoryVideo[] = [];
  const towns: HomeStoryVideo[] = [];
  const seen = new Set<string>();

  if (featured && isVideoId(featured.videoId)) {
    seen.add(featured.videoId);
  }

  const newest = [...clips].sort((a, b) => publishedTime(b.published) - publishedTime(a.published));
  for (const entry of newest) {
    if (seen.has(entry.videoId)) continue;
    const kind = kindOf(entry, ids, dailyTitles);
    if (!kind) continue;
    seen.add(entry.videoId);
    if (kind === 'town') towns.push(storyItem(entry, 'town'));
    else stories.push(storyItem(entry, 'story'));
  }

  const items: HomeStoryVideo[] = [];
  if (featured && isVideoId(featured.videoId)) {
    items.push(
      storyItem(
        clip(featured.videoId, featured.title, featured.published, false),
        'daily',
      ),
    );
  }
  return [...items, ...stories, ...towns];
}

/** Channel feed for the homepage picker. A failed read keeps the last good list. */
export async function loadHomeStoryFeed(fetchImpl: typeof fetch = fetch): Promise<FeedEntry[]> {
  if (feedCache && Date.now() - feedCache.at < FEED_TTL_MS) return feedCache.entries;
  try {
    const entries = await fetchChannelFeed(fetchImpl);
    feedCache = { at: Date.now(), entries };
    return entries;
  } catch (error) {
    console.error('home story feed failed', error);
    return feedCache?.entries ?? [];
  }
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
    return kind === 'story' || kind === 'town';
  });
}

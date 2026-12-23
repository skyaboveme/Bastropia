/**
 * Homepage Daily player picker. The saved full episode stays first; recent
 * channel uploads, including vertical story Shorts, follow newest first.
 */
import { thumbnail } from '../data/videos.ts';
import {
  fetchChannelFeed,
  isShortEntry,
  isVideoId,
  type DailyVideoRecord,
  type FeedEntry,
} from './dailyVideoFeed.ts';

export const HOME_STORY_LIMIT = 8;
const FEED_TTL_MS = 5 * 60 * 1000;

export type HomeStoryVideo = {
  videoId: string;
  title: string;
  shortTitle: string;
  published: string;
  short: boolean;
  daily: boolean;
  thumb: string;
};

let feedCache: { at: number; entries: FeedEntry[] } | null = null;

function publishedTime(value: string) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : 0;
}

/** Drop the Shorts hashtag so the picker can show a readable title. */
export function shortStoryTitle(title: string) {
  return title.replace(/(?:^|\s)#shorts\b/gi, ' ').replace(/\s+/g, ' ').trim();
}

export function homeStoryThumb(videoId: string, short: boolean) {
  return short ? `https://i.ytimg.com/vi/${videoId}/oardefault.jpg` : thumbnail(videoId, 'hqdefault');
}

function storyItem(
  videoId: string,
  title: string,
  published: string,
  short: boolean,
  daily: boolean,
): HomeStoryVideo {
  const clean = title.trim() || (daily ? 'Bastropia Daily' : 'Bastropia story');
  return {
    videoId,
    title: clean,
    shortTitle: shortStoryTitle(clean) || clean,
    published,
    short,
    daily,
    thumb: homeStoryThumb(videoId, short),
  };
}

/**
 * Daily first, then the newest unique channel uploads. Shorts stay in the
 * list because those are the story clips. A missing feed still returns the
 * saved Daily so the homepage player can load.
 */
export function homeStoryVideos(
  entries: FeedEntry[],
  featured: DailyVideoRecord | null,
  limit = HOME_STORY_LIMIT,
): HomeStoryVideo[] {
  const items: HomeStoryVideo[] = [];
  const seen = new Set<string>();
  const cap = Math.max(1, limit);

  if (featured && isVideoId(featured.videoId)) {
    seen.add(featured.videoId);
    items.push(storyItem(featured.videoId, featured.title, featured.published, false, true));
  }

  const newest = [...entries].sort((a, b) => publishedTime(b.published) - publishedTime(a.published));
  for (const entry of newest) {
    if (items.length >= cap) break;
    if (!isVideoId(entry.videoId) || seen.has(entry.videoId)) continue;
    seen.add(entry.videoId);
    items.push(storyItem(entry.videoId, entry.title, entry.published, isShortEntry(entry), false));
  }

  return items;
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

export async function loadHomeStoryVideos(featured: DailyVideoRecord | null): Promise<HomeStoryVideo[]> {
  return homeStoryVideos(await loadHomeStoryFeed(), featured);
}

import { youtubeChannel } from '../data/site.ts';
import { watchUrl } from '../data/videos.ts';
import { dailySourceLabel } from './dailyEdition.ts';
import { isShortEntry, type DailyVideoRecord, type FeedEntry } from './dailyVideoFeed.ts';
import type { LatestVideo } from './youtubeLatest.ts';

export const DAILY_SOURCE = 'Bastropia Daily';
export const DAILY_PLAYLIST_LIMIT = 8;

export type WatchGroup = 'daily' | 'local';

export type WatchItem = {
  videoId: string;
  title: string;
  source: string;
  group: WatchGroup;
  when: string;
  href: string;
  channelHref: string;
  /** ISO publish time for a Daily episode. Local rows leave this empty. */
  published?: string;
};

function publishedTime(value: string) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : 0;
}

/** Relative age for a publish timestamp. Empty when the timestamp is missing. */
export function relativeWhen(published: string, now = Date.now()): string {
  const then = Date.parse(published);
  if (!Number.isFinite(then)) return '';
  const delta = Math.max(0, now - then);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const week = 7 * day;
  if (delta < hour) {
    const count = Math.max(1, Math.round(delta / minute));
    return count === 1 ? '1 minute ago' : `${count} minutes ago`;
  }
  if (delta < day) {
    const count = Math.max(1, Math.round(delta / hour));
    return count === 1 ? '1 hour ago' : `${count} hours ago`;
  }
  if (delta < 14 * day) {
    const count = Math.max(1, Math.round(delta / day));
    return count === 1 ? '1 day ago' : `${count} days ago`;
  }
  if (delta < 8 * week) {
    const count = Math.max(1, Math.round(delta / week));
    return count === 1 ? '1 week ago' : `${count} weeks ago`;
  }
  const months = Math.max(1, Math.round(delta / (30 * day)));
  if (months < 12) return months === 1 ? '1 month ago' : `${months} months ago`;
  const years = Math.max(1, Math.round(delta / (365 * day)));
  return years === 1 ? '1 year ago' : `${years} years ago`;
}

function dailyItem(videoId: string, title: string, published: string, now: number): WatchItem {
  return {
    videoId,
    title: title.trim() || DAILY_SOURCE,
    source: dailySourceLabel(title),
    group: 'daily',
    when: relativeWhen(published, now),
    href: watchUrl(videoId),
    channelHref: youtubeChannel,
    published,
  };
}

/**
 * Recent full editions from the channel videos page, newest first.
 * The page already speaks the age ("12 hours ago"), so that label is kept.
 * A saved episode is used only when the page has no full edition.
 */
export function dailyItemsFromChannel(
  videos: { videoId: string; title: string; when: string }[],
  featured: DailyVideoRecord | null,
  now = Date.now(),
): WatchItem[] {
  const rows = videos.filter((video) => !isShortEntry({
    videoId: video.videoId,
    title: video.title,
    published: '',
    link: watchUrl(video.videoId),
  }));
  const items = rows.slice(0, DAILY_PLAYLIST_LIMIT).map((video) => ({
    ...dailyItem(video.videoId, video.title, '', now),
    when: video.when,
  }));
  if (items.length) return items;
  return featured ? dailyItems([], featured, now) : [];
}

/**
 * Recent full editions, newest first. Shorts are dropped from the feed markup.
 * The saved newest episode is included even when the feed is empty or stale.
 */
export function dailyItems(entries: FeedEntry[], featured: DailyVideoRecord | null, now = Date.now()): WatchItem[] {
  const rows: { videoId: string; title: string; published: string }[] = [];
  const seen = new Set<string>();
  const add = (videoId: string, title: string, published: string) => {
    if (!videoId || seen.has(videoId)) return;
    seen.add(videoId);
    rows.push({ videoId, title, published });
  };
  for (const entry of entries) {
    if (isShortEntry(entry)) continue;
    add(entry.videoId, entry.title, entry.published);
  }
  if (featured && !isShortEntry({
    videoId: featured.videoId,
    title: featured.title,
    published: featured.published,
    link: '',
  })) {
    add(featured.videoId, featured.title, featured.published);
  }
  rows.sort((a, b) => publishedTime(b.published) - publishedTime(a.published));
  return rows.slice(0, DAILY_PLAYLIST_LIMIT).map((row) => dailyItem(row.videoId, row.title, row.published, now));
}

export function localItems(videos: LatestVideo[]): WatchItem[] {
  return videos.map((video) => ({
    videoId: video.videoId,
    title: video.title,
    source: video.channel.name,
    group: 'local' as const,
    when: video.when,
    href: video.href,
    channelHref: video.channelHref,
  }));
}

/** Daily episodes first, then the newest video from each local channel. */
export function watchPlaylist(daily: WatchItem[], local: WatchItem[]): WatchItem[] {
  const seen = new Set<string>();
  const items: WatchItem[] = [];
  for (const item of [...daily, ...local]) {
    if (seen.has(item.videoId)) continue;
    seen.add(item.videoId);
    items.push(item);
  }
  return items;
}

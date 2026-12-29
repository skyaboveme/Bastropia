/**
 * Today's news on Bastropia TV. Pure helpers: Chicago calendar date, story
 * video intake (including vertical Shorts), and the Up Next payload.
 */
import { DEFAULT_SHORT_SECONDS } from './tvCatalog.ts';
import { isVideoId } from './dailyVideoFeed.ts';
import { centralParts, guideTime, type Grid, type GridVideo } from './tvGrid.ts';
import { DEFAULT_VIDEO_SECONDS } from './tvSchedule.ts';

export const TV_NEWS_TZ = 'America/Chicago';
export const NO_NEWS_TODAY = "Today's news will appear here as stories and Bastropia Daily publish";

const YT_ID = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i;
const MP4_URL = /^(https:\/\/media\.bastropia\.com\/|\/media\/).+\.mp4(?:$|\?)/i;

export type NewsVideo = GridVideo & {
  published?: string;
  story?: boolean;
  vertical?: boolean;
  href?: string;
};

export type StoryVideoInput = {
  youtube?: string;
  youtubeId?: string;
  youtubeUrl?: string;
  videoUrl?: string;
  mp4?: string;
  src?: string;
  poster?: string;
  durationSeconds?: number;
  vertical?: boolean;
  title?: string;
};

export type StoryInput = {
  id: string;
  title: string;
  pubDate: string | Date;
  video?: StoryVideoInput | null;
};

export type UpNextInfo = {
  title: string;
  href?: string;
  startMs: number;
  startLabel: string;
  startsInMs: number;
  startsInLabel: string;
};

/** YYYY-MM-DD in America/Chicago. */
export function chicagoDateKey(ms: number) {
  return centralParts(ms).dateKey;
}

export function youtubeIdFrom(value: string | undefined | null) {
  if (!value) return null;
  const trimmed = value.trim();
  if (isVideoId(trimmed)) return trimmed;
  const match = trimmed.match(YT_ID);
  return match && isVideoId(match[1]) ? match[1] : null;
}

export function isVerticalVideo(video: { short?: boolean; vertical?: boolean; title?: string; href?: string; src?: string }) {
  if (video.short || video.vertical) return true;
  if (video.title && /(?:^|\s)#shorts\b/i.test(video.title)) return true;
  if (video.href && /\/shorts\//i.test(video.href)) return true;
  if (video.src && /\/shorts\//i.test(video.src)) return true;
  return false;
}

export function isNewsVideo(video: NewsVideo) {
  if (video.r2) return false;
  if (video.story) return true;
  const title = video.title ?? '';
  return /bastropia daily/i.test(title) || /evening edition/i.test(title) || /week ahead/i.test(title) || /conditions/i.test(title) || /#shorts\b/i.test(title);
}

function publishedDay(video: NewsVideo) {
  if (!video.published) return '';
  const time = Date.parse(video.published);
  return Number.isFinite(time) ? chicagoDateKey(time) : '';
}

function stamp(value: string | Date) {
  return value instanceof Date ? value.toISOString() : value;
}

function mp4From(video: StoryVideoInput) {
  for (const value of [video.videoUrl, video.mp4, video.src]) {
    if (typeof value === 'string' && MP4_URL.test(value.trim())) return value.trim();
  }
  return null;
}

function clipSeconds(value: number | undefined, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function clipPoster(value: string | undefined) {
  const poster = value?.trim() ?? '';
  return poster || undefined;
}

/** Published story clips, including Shorts URLs and hosted MP4s. */
export function storyVideosFromNews(stories: StoryInput[], catalog: NewsVideo[] = []): NewsVideo[] {
  const byId = new Map(catalog.map((v) => [v.videoId, v]));
  const out: NewsVideo[] = [];
  const seen = new Set<string>();
  for (const story of stories) {
    const clip = story.video;
    if (!clip) continue;
    const href = `/news/${story.id}`;
    const published = stamp(story.pubDate);
    const youtube = youtubeIdFrom(clip.youtube) ?? youtubeIdFrom(clip.youtubeId) ?? youtubeIdFrom(clip.youtubeUrl);
    if (youtube && !seen.has(youtube)) {
      seen.add(youtube);
      const known = byId.get(youtube);
      const vertical = Boolean(clip.vertical) || isVerticalVideo({ ...known, title: clip.title ?? known?.title ?? story.title, href: clip.youtubeUrl ?? clip.youtube });
      out.push({
        source: 'youtube',
        videoId: youtube,
        title: clip.title?.trim() || known?.title || story.title,
        durationSeconds: known?.durationSeconds ?? clipSeconds(clip.durationSeconds, vertical ? DEFAULT_SHORT_SECONDS : DEFAULT_VIDEO_SECONDS),
        short: vertical,
        vertical,
        story: true,
        published: known?.published ?? published,
        href,
        poster: clipPoster(clip.poster) ?? known?.poster,
      });
      continue;
    }
    const src = mp4From(clip);
    if (!src) continue;
    const videoId = `story:${story.id}`;
    if (seen.has(videoId)) continue;
    seen.add(videoId);
    const vertical = Boolean(clip.vertical);
    out.push({
      source: 'mp4',
      videoId,
      title: clip.title?.trim() || story.title,
      durationSeconds: clipSeconds(clip.durationSeconds, vertical ? DEFAULT_SHORT_SECONDS : 120),
      short: vertical,
      vertical,
      story: true,
      published,
      src,
      poster: clipPoster(clip.poster),
      href,
    });
  }
  return out;
}

/** Catalog first, then story clips that were not already on the channel list. Matching ids pick up the story link. */
export function mergeStoryVideos(catalog: NewsVideo[], stories: NewsVideo[]): NewsVideo[] {
  const storyById = new Map(stories.map((v) => [v.videoId, v]));
  const merged = catalog.map((video) => {
    const story = storyById.get(video.videoId);
    if (!story) return video;
    return {
      ...video,
      story: true,
      short: Boolean(video.short || story.short || story.vertical),
      vertical: Boolean(video.vertical || story.vertical || story.short),
      href: story.href ?? video.href,
      published: video.published ?? story.published,
      title: video.title || story.title,
      poster: video.poster ?? story.poster,
      durationSeconds: video.durationSeconds || story.durationSeconds,
    };
  });
  const have = new Set(merged.map((v) => v.videoId));
  for (const story of stories) if (!have.has(story.videoId)) merged.push(story);
  return merged;
}

/** News from `now`'s Chicago date, plus non-news items such as classic R2 shows. */
export function filterTodayNews<T extends NewsVideo>(videos: T[], nowMs: number): T[] {
  const today = chicagoDateKey(nowMs);
  return videos.filter((video) => {
    if (video.r2) return true;
    return isNewsVideo(video) && publishedDay(video) === today;
  });
}

export function todayNewsVideos<T extends NewsVideo>(videos: T[], nowMs: number): T[] {
  const today = chicagoDateKey(nowMs);
  return videos.filter((video) => isNewsVideo(video) && publishedDay(video) === today);
}

/** Every published story clip, newest first. Evergreen guides stay here after their publish day. */
export function publishedStoryVideos<T extends NewsVideo>(videos: T[]): T[] {
  return videos
    .filter((video) => video.story)
    .slice()
    .sort((a, b) => Date.parse(b.published ?? '') - Date.parse(a.published ?? '') || a.title.localeCompare(b.title));
}

export function startsInLabel(ms: number) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 45) return 'in less than a minute';
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `in ${hours} hr ${rest} min` : `in ${hours} hr`;
}

export function upNextWhen(next: Pick<UpNextInfo, 'startLabel' | 'startsInLabel' | 'startsInMs'>) {
  return next.startsInMs < 45 * 60_000 ? `${next.startLabel} CT · ${next.startsInLabel}` : `${next.startLabel} CT`;
}

/** The next scheduled segment after whatever is on air at `ms`. */
export function upNextForPlayer(grid: Grid, ms: number): UpNextInfo | null {
  const current = grid.at(ms);
  if (!current) return null;
  const following = grid.after(ms, 1)[0];
  if (!following) return null;
  const startsInMs = Math.max(0, following.startMs - ms);
  return {
    title: following.title,
    href: following.href,
    startMs: following.startMs,
    startLabel: guideTime(following.startMs),
    startsInMs,
    startsInLabel: startsInLabel(startsInMs),
  };
}

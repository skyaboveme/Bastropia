/**
 * Bastropia TV catalog: every public video on the Bastropia YouTube channel
 * (full editions and Shorts) plus the Bastropia videos hosted on the site
 * that are not on YouTube, in one deterministic newest-first order.
 * Pure helpers only; tvCatalogStore.ts does the KV and network work.
 *
 * Sources, lowest to highest trust for durations and shortness:
 *   seed (src/data/tvYoutubeSeed.json) > previous snapshot > uploads RSS >
 *   uploads playlist page. New ids found by RSS or the playlist join the list.
 */
import { isEveningEditionTitle } from './dailyEdition.ts';
import { isShortEntry, isVideoId, type FeedEntry } from './dailyVideoFeed.ts';
import { DEFAULT_VIDEO_SECONDS } from './tvSchedule.ts';
import type { TvHostedVideo } from '../data/tvHostedVideos.ts';

export const TV_CATALOG_KV_KEY = 'tv:catalog';
/** Bumped when the snapshot shape changes. Older snapshots are ignored (durations are still reused). */
export const TV_CATALOG_SCHEMA = 2;
/** The catalog is rebuilt at most this often, so every viewer sees one snapshot. */
export const TV_CATALOG_FRESH_MS = 20 * 60 * 1000;
/** Anything longer is treated as a bad reading. */
export const MAX_VIDEO_SECONDS = 4 * 3600;
/** Used for a new Short until its real length is read. */
export const DEFAULT_SHORT_SECONDS = 35;
/** A playlist entry with no other hint is a Short when it is this short or less. */
const SHORT_MAX_SECONDS = 60;

export type TvSource = 'youtube' | 'mp4';

export type TvCatalogVideo = {
  source: TvSource;
  /** YouTube video id, or `mp4:<file name>` for hosted files. Unique in a catalog. */
  videoId: string;
  title: string;
  published: string;
  /** Seconds the schedule uses. A default until the real length is read. */
  durationSeconds: number;
  durationKnown: boolean;
  /** Vertical Short rather than a full edition. */
  short: boolean;
  /** mp4 only: path under the site root. */
  src?: string;
  /** mp4 only: poster image path. */
  poster?: string;
};

export type TvCatalog = {
  schema: typeof TV_CATALOG_SCHEMA;
  /** Short hash of ids and durations. Same value means same schedule. */
  version: string;
  checkedAt: string;
  videos: TvCatalogVideo[];
};

export type TvSeedVideo = {
  videoId: string;
  title: string;
  published: string;
  durationSeconds: number;
  isShort: boolean;
};

/** A row read from the uploads playlist page. No publish date is available there. */
export type PlaylistItem = { videoId: string; title: string; durationSeconds: number | null };

/** "lengthSeconds":"312" from a watch page's player response. */
export function parseLengthSeconds(html: string): number | null {
  const match = html.match(/"lengthSeconds"\s*:\s*"?(\d{1,6})"?/);
  if (!match) return null;
  const n = Number(match[1]);
  return n > 0 && n <= MAX_VIDEO_SECONDS ? n : null;
}

/** "2:10" -> 130, "1:02:05" -> 3725. */
export function parseClockText(text: string): number | null {
  const parts = text.trim().split(':');
  if (parts.length < 2 || parts.length > 3 || !parts.every((p) => /^\d{1,2}$/.test(p))) return null;
  const n = parts.reduce((sum, p) => sum * 60 + Number(p), 0);
  return n > 0 && n <= MAX_VIDEO_SECONDS ? n : null;
}

/**
 * Entries from the uploads playlist page (ytInitialData lockupViewModel rows,
 * or the older playlistVideoRenderer / videoRenderer rows). Best effort: a
 * page that does not parse gives an empty list.
 */
export function parsePlaylistPage(html: string): PlaylistItem[] {
  const start = html.indexOf('ytInitialData');
  if (start < 0) return [];
  const open = html.indexOf('{', start);
  const end = html.indexOf(';</script>', open);
  if (open < 0 || end < 0) return [];
  let data: unknown;
  try {
    data = JSON.parse(html.slice(open, end));
  } catch {
    return [];
  }
  const items: PlaylistItem[] = [];
  const seen = new Set<string>();
  const add = (videoId: unknown, title: unknown, clock: unknown) => {
    if (typeof videoId !== 'string' || !isVideoId(videoId) || seen.has(videoId)) return;
    if (typeof title !== 'string' || !title.trim()) return;
    seen.add(videoId);
    items.push({ videoId, title: title.trim(), durationSeconds: typeof clock === 'string' ? parseClockText(clock) : null });
  };
  const text = (v: any): string | undefined => v?.simpleText ?? v?.runs?.map((r: any) => r.text).join('');
  const walk = (node: any, depth: number) => {
    if (!node || typeof node !== 'object' || depth > 40) return;
    if (Array.isArray(node)) {
      for (const child of node) walk(child, depth + 1);
      return;
    }
    const lockup = node.lockupViewModel;
    if (lockup && typeof lockup === 'object') {
      const badges = lockup.contentImage?.thumbnailViewModel?.overlays?.flatMap((o: any) => o?.thumbnailBottomOverlayViewModel?.badges ?? []) ?? [];
      const clock = badges.map((b: any) => b?.thumbnailBadgeViewModel?.text).find((t: unknown) => typeof t === 'string' && /\d:\d/.test(t));
      add(lockup.contentId, lockup.metadata?.lockupMetadataViewModel?.title?.content, clock);
    }
    for (const key of ['playlistVideoRenderer', 'videoRenderer']) {
      const r = node[key];
      if (r && typeof r === 'object') add(r.videoId, text(r.title), text(r.lengthText));
    }
    for (const child of Object.values(node)) walk(child, depth + 1);
  };
  walk(data, 0);
  return items;
}

const centralDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Chicago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** YYYY-MM-DD in Central Time, or '' for an unreadable stamp. */
export function centralDay(published: string) {
  const time = Date.parse(published);
  return Number.isFinite(time) ? centralDate.format(new Date(time)) : '';
}

function publishedMs(value: string) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : 0;
}

export function normalizeTitle(title: string) {
  return title
    .toLowerCase()
    .replace(/#\w+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function hostedId(file: string) {
  return `mp4:${file}`;
}

export function hostedToVideo(h: TvHostedVideo): TvCatalogVideo {
  return {
    source: 'mp4',
    videoId: hostedId(h.file),
    title: h.title,
    published: `${h.date}T06:00:00-06:00`,
    durationSeconds: h.durationSeconds,
    durationKnown: true,
    short: h.short,
    src: `/media/${h.file}`,
    ...(h.poster ? { poster: h.poster } : {}),
  };
}

/** Hosted videos that are not already on YouTube (same Central date, same kind, same title). */
export function dedupeHosted(hosted: TvCatalogVideo[], youtube: TvCatalogVideo[]) {
  const onYoutube = new Set(youtube.map((v) => `${centralDay(v.published)}|${v.short ? 's' : 'f'}|${normalizeTitle(v.title)}`));
  const kept: TvCatalogVideo[] = [];
  const skipped: TvCatalogVideo[] = [];
  for (const v of hosted) {
    (onYoutube.has(`${centralDay(v.published)}|${v.short ? 's' : 'f'}|${normalizeTitle(v.title)}`) ? skipped : kept).push(v);
  }
  return { kept, skipped };
}

/** Newest first; equal times fall back to the id so the order never wobbles. */
export function sortCatalog(videos: TvCatalogVideo[]) {
  return [...videos].sort((a, b) => publishedMs(b.published) - publishedMs(a.published) || (a.videoId < b.videoId ? -1 : a.videoId > b.videoId ? 1 : 0));
}

export function catalogVersion(videos: Pick<TvCatalogVideo, 'videoId' | 'durationSeconds'>[]) {
  const text = videos.map((v) => `${v.videoId}:${v.durationSeconds}`).join('|');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export type CatalogInput = {
  seed: TvSeedVideo[];
  hosted: TvHostedVideo[];
  /** Uploads RSS entries (any order, Shorts included). */
  feed?: FeedEntry[];
  /** Uploads playlist page entries. */
  playlist?: PlaylistItem[];
  /** The last good snapshot, if any: its YouTube videos stay and keep their dates. */
  previous?: TvCatalog | null;
  /** Lengths read earlier (watch page lookups, old snapshots). */
  known?: Map<string, number>;
  checkedAt: string;
};

export type CatalogCounts = { youtube: number; mp4: number; hostedSkipped: number; feedOnly: number; playlistOnly: number };

export function buildCatalogDetailed(input: CatalogInput): { catalog: TvCatalog; counts: CatalogCounts } {
  const { seed, hosted, feed = [], playlist = [], previous = null, known = new Map<string, number>(), checkedAt } = input;
  const youtube = new Map<string, TvCatalogVideo>();
  const seedIds = new Set<string>();
  let feedOnly = 0;
  let playlistOnly = 0;

  const lengthFor = (id: string, fallback?: number | null) => known.get(id) ?? fallback ?? undefined;
  const put = (id: string, v: Omit<TvCatalogVideo, 'source' | 'videoId' | 'durationSeconds' | 'durationKnown'>, length: number | undefined, short: boolean) => {
    youtube.set(id, {
      source: 'youtube',
      videoId: id,
      ...v,
      short,
      durationSeconds: length ?? (short ? DEFAULT_SHORT_SECONDS : DEFAULT_VIDEO_SECONDS),
      durationKnown: length !== undefined,
    });
  };

  for (const s of seed) {
    if (!isVideoId(s.videoId) || youtube.has(s.videoId)) continue;
    seedIds.add(s.videoId);
    put(s.videoId, { title: s.title.slice(0, 180), published: s.published }, s.durationSeconds > 0 ? s.durationSeconds : undefined, Boolean(s.isShort));
  }
  for (const v of previous?.videos ?? []) {
    if (v.source !== 'youtube' || youtube.has(v.videoId)) continue;
    put(v.videoId, { title: v.title, published: v.published }, v.durationKnown ? v.durationSeconds : lengthFor(v.videoId), v.short);
  }
  for (const e of feed) {
    if (!isVideoId(e.videoId)) continue;
    const have = youtube.get(e.videoId);
    if (have) continue;
    feedOnly += 1;
    put(e.videoId, { title: e.title.slice(0, 180), published: e.published }, lengthFor(e.videoId), isShortEntry(e));
  }
  for (const p of playlist) {
    if (youtube.has(p.videoId)) continue;
    playlistOnly += 1;
    // The playlist page has no dates. A video RSS missed is new: stamp it when first seen.
    const length = lengthFor(p.videoId, p.durationSeconds);
    put(
      p.videoId,
      { title: p.title.slice(0, 180), published: checkedAt },
      length,
      !isEveningEditionTitle(p.title) && (/#shorts\b/i.test(p.title) || (length !== undefined && length <= SHORT_MAX_SECONDS)),
    );
  }
  // A late-known length (watch page lookup) beats a default, never a seeded length.
  for (const v of youtube.values()) {
    const length = known.get(v.videoId);
    if (!v.durationKnown && length) {
      v.durationSeconds = length;
      v.durationKnown = true;
    }
  }

  const youtubeList = [...youtube.values()];
  const { kept, skipped } = dedupeHosted(hosted.map(hostedToVideo), youtubeList);
  const videos = sortCatalog([...youtubeList, ...kept]);
  return {
    catalog: { schema: TV_CATALOG_SCHEMA, version: catalogVersion(videos), checkedAt, videos },
    counts: { youtube: youtubeList.length, mp4: kept.length, hostedSkipped: skipped.length, feedOnly, playlistOnly },
  };
}

export function buildCatalog(input: CatalogInput): TvCatalog {
  return buildCatalogDetailed(input).catalog;
}

/** Lengths from any snapshot, including one written by the older code (no `source`). */
export function knownLengthsFrom(value: unknown): Map<string, number> {
  const known = new Map<string, number>();
  const videos = value && typeof value === 'object' ? (value as { videos?: unknown }).videos : null;
  if (!Array.isArray(videos)) return known;
  for (const v of videos) {
    if (!v || typeof v !== 'object') continue;
    const r = v as Record<string, unknown>;
    if (
      r.durationKnown === true &&
      typeof r.videoId === 'string' &&
      isVideoId(r.videoId) &&
      typeof r.durationSeconds === 'number' &&
      r.durationSeconds > 0 &&
      r.durationSeconds <= MAX_VIDEO_SECONDS
    ) {
      known.set(r.videoId, r.durationSeconds);
    }
  }
  return known;
}

/** True only for current-shape snapshots. Older ones fail and are rebuilt. */
export function isTvCatalog(value: unknown): value is TvCatalog {
  if (!value || typeof value !== 'object') return false;
  const c = value as Record<string, unknown>;
  if (c.schema !== TV_CATALOG_SCHEMA || typeof c.version !== 'string' || typeof c.checkedAt !== 'string' || !Array.isArray(c.videos)) return false;
  return c.videos.every((v) => {
    if (!v || typeof v !== 'object') return false;
    const r = v as Record<string, unknown>;
    const idOk =
      r.source === 'youtube'
        ? typeof r.videoId === 'string' && isVideoId(r.videoId)
        : r.source === 'mp4' && typeof r.videoId === 'string' && typeof r.src === 'string' && r.src.startsWith('/media/');
    return (
      idOk &&
      typeof r.title === 'string' &&
      typeof r.published === 'string' &&
      typeof r.short === 'boolean' &&
      typeof r.durationSeconds === 'number' &&
      Number.isFinite(r.durationSeconds) &&
      r.durationSeconds > 0
    );
  });
}

export function isCatalogFresh(catalog: TvCatalog, now = Date.now()) {
  const at = Date.parse(catalog.checkedAt);
  return Number.isFinite(at) && now - at >= 0 && now - at < TV_CATALOG_FRESH_MS;
}

/** The fields the /tv player reads, shared by the page and /api/tv. */
export type TvClientVideo = Pick<TvCatalogVideo, 'source' | 'videoId' | 'title' | 'durationSeconds' | 'short' | 'src' | 'poster' | 'published'>;

export function toClientVideo(v: TvCatalogVideo): TvClientVideo {
  return {
    source: v.source,
    videoId: v.videoId,
    title: v.title,
    durationSeconds: v.durationSeconds,
    short: v.short,
    published: v.published,
    ...(v.src ? { src: v.src } : {}),
    ...(v.poster ? { poster: v.poster } : {}),
  };
}

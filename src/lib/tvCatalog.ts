/**
 * Bastropia TV catalog: the Bastropia channel's own full-length uploads,
 * newest first, from the same uploads feed /videos uses. Pure helpers only;
 * tvCatalogStore.ts does the KV and network work.
 */
import { isShortEntry, isVideoId, type FeedEntry } from './dailyVideoFeed.ts';
import { DEFAULT_VIDEO_SECONDS } from './tvSchedule.ts';

export const TV_CATALOG_KV_KEY = 'tv:catalog';
/** Newest uploads kept in rotation. */
export const TV_CATALOG_SIZE = 12;
/** The catalog is rebuilt at most this often, so every viewer sees one snapshot. */
export const TV_CATALOG_FRESH_MS = 20 * 60 * 1000;
/** Anything longer is treated as a bad reading. */
export const MAX_VIDEO_SECONDS = 4 * 3600;

export type TvCatalogVideo = {
  videoId: string;
  title: string;
  published: string;
  /** Seconds the schedule uses. Equals DEFAULT_VIDEO_SECONDS until the real length is read. */
  durationSeconds: number;
  durationKnown: boolean;
};

export type TvCatalog = {
  /** Short hash of ids and durations. Same value means same schedule. */
  version: string;
  checkedAt: string;
  videos: TvCatalogVideo[];
};

/** "lengthSeconds":"312" from a watch page's player response. */
export function parseLengthSeconds(html: string): number | null {
  const match = html.match(/"lengthSeconds"\s*:\s*"?(\d{1,6})"?/);
  if (!match) return null;
  const n = Number(match[1]);
  return n > 0 && n <= MAX_VIDEO_SECONDS ? n : null;
}

/** Full-length uploads only, newest first, bounded. */
export function selectCatalogEntries(entries: FeedEntry[], size = TV_CATALOG_SIZE): FeedEntry[] {
  const seen = new Set<string>();
  const out: FeedEntry[] = [];
  const time = (e: FeedEntry) => (Number.isFinite(Date.parse(e.published)) ? Date.parse(e.published) : 0);
  for (const entry of [...entries].sort((a, b) => time(b) - time(a))) {
    if (isShortEntry(entry) || seen.has(entry.videoId)) continue;
    seen.add(entry.videoId);
    out.push(entry);
    if (out.length >= size) break;
  }
  return out;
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

export function buildCatalog(
  entries: FeedEntry[],
  known: Map<string, number>,
  checkedAt: string,
  size = TV_CATALOG_SIZE,
): TvCatalog {
  const videos = selectCatalogEntries(entries, size).map((entry) => {
    const length = known.get(entry.videoId);
    return {
      videoId: entry.videoId,
      title: entry.title.slice(0, 180),
      published: entry.published,
      durationSeconds: length ?? DEFAULT_VIDEO_SECONDS,
      durationKnown: length !== undefined,
    };
  });
  return { version: catalogVersion(videos), checkedAt, videos };
}

export function isTvCatalog(value: unknown): value is TvCatalog {
  if (!value || typeof value !== 'object') return false;
  const c = value as Record<string, unknown>;
  if (typeof c.version !== 'string' || typeof c.checkedAt !== 'string' || !Array.isArray(c.videos)) return false;
  return c.videos.every((v) => {
    if (!v || typeof v !== 'object') return false;
    const r = v as Record<string, unknown>;
    return (
      typeof r.videoId === 'string' &&
      isVideoId(r.videoId) &&
      typeof r.title === 'string' &&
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

/** Last resort: the stored daily edition as a one-video catalog. */
export function catalogFromDaily(
  daily: { videoId: string; title: string; published: string } | null,
  known: Map<string, number>,
  checkedAt: string,
): TvCatalog | null {
  if (!daily) return null;
  return buildCatalog(
    [{ videoId: daily.videoId, title: daily.title, published: daily.published, link: '' }],
    known,
    checkedAt,
    1,
  );
}

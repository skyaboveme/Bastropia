/**
 * KV and network side of the Bastropia TV catalog.
 *
 * One snapshot lives in KV under `tv:catalog`. Pages read it and rebuild at
 * most every 20 minutes, so every viewer in that window gets the same list
 * and therefore the same schedule. The list is the bundled channel seed, the
 * live uploads RSS (newest 15) and the uploads playlist page (whole channel,
 * best effort), plus the hosted MP4 manifest. Seeded and previously read
 * lengths are reused; only a few unknown ones are looked up per rebuild.
 *
 * Failure order: fresh KV, rebuilt from the network, the previous (stale)
 * snapshot, the bundled seed and manifest on their own. Old-shape snapshots
 * are ignored except for the durations they carry.
 */
import { fetchChannelFeed, UPLOADS_PLAYLIST_ID, type FeedEntry } from './dailyVideoFeed';
import { sessionKv, type SessionKv } from './sessionKv';
import seedFile from '../data/tvYoutubeSeed.json';
import { TV_HOSTED_VIDEOS } from '../data/tvHostedVideos';
import {
  TV_CATALOG_FRESH_MS,
  TV_CATALOG_KV_KEY,
  buildCatalog,
  isCatalogFresh,
  isTvCatalog,
  knownLengthsFrom,
  parseLengthSeconds,
  parsePlaylistPage,
  type PlaylistItem,
  type TvCatalog,
  type TvSeedVideo,
} from './tvCatalog';

const SEED = seedFile.videos as TvSeedVideo[];
const USER_AGENT = 'Mozilla/5.0 (compatible; Bastropia/1.0; +https://bastropia.com)';
/** Per rebuild, so one refresh stays well inside the Worker subrequest budget (feed + playlist + this). */
const MAX_LENGTH_LOOKUPS = 6;
const RETRY_AFTER_FAILURE_MS = 3 * 60 * 1000;
const MAX_PLAYLIST_CHARS = 3_000_000;

let memory: TvCatalog | null = null;
let pending: Promise<TvCatalog> | null = null;
let failedAt = 0;

function kv(): SessionKv | undefined {
  try {
    return sessionKv();
  } catch {
    return undefined;
  }
}

type Stored = { catalog: TvCatalog | null; known: Map<string, number> };

async function readStored(): Promise<Stored> {
  try {
    const store = kv();
    if (!store) return { catalog: null, known: new Map() };
    const value = await store.get(TV_CATALOG_KV_KEY, 'json');
    return { catalog: isTvCatalog(value) ? value : null, known: knownLengthsFrom(value) };
  } catch (error) {
    console.error('tv catalog read failed', error);
    return { catalog: null, known: new Map() };
  }
}

async function writeStored(catalog: TvCatalog) {
  try {
    await kv()?.put(TV_CATALOG_KV_KEY, JSON.stringify(catalog), { expirationTtl: 7 * 24 * 3600 });
  } catch (error) {
    console.error('tv catalog write failed', error);
  }
}

async function lengthOf(videoId: string): Promise<number | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
      signal: controller.signal,
      headers: { 'user-agent': USER_AGENT, accept: 'text/html', 'accept-language': 'en-US,en;q=0.9' },
    });
    if (!response.ok) return null;
    const html = (await response.text()).slice(0, 1_500_000);
    return parseLengthSeconds(html);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPlaylist(): Promise<PlaylistItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`https://www.youtube.com/playlist?list=${UPLOADS_PLAYLIST_ID}&hl=en`, {
      signal: controller.signal,
      headers: { 'user-agent': USER_AGENT, accept: 'text/html', 'accept-language': 'en-US,en;q=0.9' },
    });
    if (!response.ok) return [];
    return parsePlaylistPage((await response.text()).slice(0, MAX_PLAYLIST_CHARS));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function rebuild(previous: TvCatalog | null, storedKnown: Map<string, number>): Promise<TvCatalog> {
  const now = Date.now();
  const checkedAt = new Date(now).toISOString();
  const known = new Map(storedKnown);
  for (const v of previous?.videos ?? []) if (v.source === 'youtube' && v.durationKnown) known.set(v.videoId, v.durationSeconds);
  const [feedResult, playlist] = await Promise.all([
    fetchChannelFeed().then(
      (entries) => ({ ok: true as const, entries }),
      (error) => {
        console.error('tv catalog feed failed', error);
        return { ok: false as const, entries: [] as FeedEntry[] };
      },
    ),
    fetchPlaylist(),
  ]);
  const input = { seed: SEED, hosted: TV_HOSTED_VIDEOS, feed: feedResult.entries, playlist, previous, known, checkedAt };
  try {
    let catalog = buildCatalog(input);
    // New videos only: seeded lengths are already known.
    const missing = catalog.videos.filter((v) => v.source === 'youtube' && !v.durationKnown).slice(0, MAX_LENGTH_LOOKUPS);
    if (missing.length) {
      const lengths = await Promise.all(missing.map((v) => lengthOf(v.videoId)));
      missing.forEach((v, i) => {
        const length = lengths[i];
        if (length) known.set(v.videoId, length);
      });
      catalog = buildCatalog({ ...input, known });
    }
    if (!feedResult.ok && !playlist.length) {
      // Nothing live answered: serve what we have and look again soon.
      failedAt = now;
      const retry = { ...catalog, checkedAt: new Date(now - TV_CATALOG_FRESH_MS + RETRY_AFTER_FAILURE_MS).toISOString() };
      await writeStored(retry);
      return retry;
    }
    await writeStored(catalog);
    failedAt = 0;
    return catalog;
  } catch (error) {
    console.error('tv catalog refresh failed', error);
    failedAt = now;
    if (previous?.videos.length) return previous;
    return buildCatalog({ seed: SEED, hosted: TV_HOSTED_VIDEOS, known, checkedAt });
  }
}

export async function currentTvCatalog(): Promise<TvCatalog> {
  const now = Date.now();
  if (memory && isCatalogFresh(memory, now)) return memory;
  const stored = await readStored();
  if (stored.catalog && isCatalogFresh(stored.catalog, now)) {
    memory = stored.catalog;
    return stored.catalog;
  }
  const previous = stored.catalog ?? memory;
  // Cold start after a failed rebuild with nothing saved: do not hammer YouTube.
  if (!previous && failedAt && now - failedAt < RETRY_AFTER_FAILURE_MS && memory) return memory;
  pending ??= rebuild(previous, stored.known).finally(() => {
    pending = null;
  });
  const catalog = await pending;
  memory = catalog;
  return catalog;
}

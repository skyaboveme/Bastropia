/**
 * KV and network side of the Bastropia TV catalog.
 *
 * One snapshot lives in KV under `tv:catalog`. Pages read it and rebuild at
 * most every 20 minutes, so every viewer in that window gets the same list
 * and therefore the same schedule. Durations are read once per video from
 * the watch page and then carried forward inside the snapshot.
 *
 * Failure order: fresh KV, rebuilt from the channel feed, the previous
 * (stale) snapshot, the stored daily edition, an empty catalog (page shows a slate).
 */
import { fetchChannelFeed } from './dailyVideoFeed';
import { readDailyVideo } from './dailyVideo';
import { sessionKv, type SessionKv } from './sessionKv';
import {
  TV_CATALOG_FRESH_MS,
  TV_CATALOG_KV_KEY,
  buildCatalog,
  catalogFromDaily,
  isCatalogFresh,
  isTvCatalog,
  parseLengthSeconds,
  selectCatalogEntries,
  type TvCatalog,
} from './tvCatalog';

const USER_AGENT = 'Mozilla/5.0 (compatible; Bastropia/1.0; +https://bastropia.com)';
/** Per rebuild, so one refresh stays well inside the Worker subrequest budget. */
const MAX_LENGTH_LOOKUPS = 6;
const RETRY_AFTER_FAILURE_MS = 3 * 60 * 1000;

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

async function readStored(): Promise<TvCatalog | null> {
  try {
    const store = kv();
    if (!store) return null;
    const value = await store.get(TV_CATALOG_KV_KEY, 'json');
    return isTvCatalog(value) ? value : null;
  } catch (error) {
    console.error('tv catalog read failed', error);
    return null;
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

function knownLengths(previous: TvCatalog | null) {
  const known = new Map<string, number>();
  for (const v of previous?.videos ?? []) if (v.durationKnown) known.set(v.videoId, v.durationSeconds);
  return known;
}

async function rebuild(previous: TvCatalog | null): Promise<TvCatalog> {
  const now = Date.now();
  const known = knownLengths(previous);
  try {
    const entries = await fetchChannelFeed();
    const chosen = selectCatalogEntries(entries);
    if (!chosen.length) throw new Error('no full-length uploads in feed');
    const missing = chosen.filter((e) => !known.has(e.videoId)).slice(0, MAX_LENGTH_LOOKUPS);
    const lengths = await Promise.all(missing.map((e) => lengthOf(e.videoId)));
    missing.forEach((e, i) => {
      const length = lengths[i];
      if (length) known.set(e.videoId, length);
    });
    const catalog = buildCatalog(entries, known, new Date(now).toISOString());
    await writeStored(catalog);
    failedAt = 0;
    return catalog;
  } catch (error) {
    console.error('tv catalog refresh failed', error);
    failedAt = now;
    if (previous?.videos.length) {
      // Keep serving the last good list, and look again in a few minutes.
      const retry = { ...previous, checkedAt: new Date(now - TV_CATALOG_FRESH_MS + RETRY_AFTER_FAILURE_MS).toISOString() };
      await writeStored(retry);
      return retry;
    }
    const fallback = catalogFromDaily(await readDailyVideo().catch(() => null), known, new Date(now).toISOString());
    return fallback ?? { version: 'empty', checkedAt: new Date(now).toISOString(), videos: [] };
  }
}

export async function currentTvCatalog(): Promise<TvCatalog> {
  const now = Date.now();
  if (memory && isCatalogFresh(memory, now)) return memory;
  const stored = await readStored();
  if (stored && isCatalogFresh(stored, now)) {
    memory = stored;
    return stored;
  }
  const previous = stored ?? memory;
  // Cold start after a failed rebuild with nothing saved: do not hammer YouTube.
  if (!previous && failedAt && now - failedAt < RETRY_AFTER_FAILURE_MS && memory) return memory;
  pending ??= rebuild(previous).finally(() => {
    pending = null;
  });
  const catalog = await pending;
  memory = catalog;
  return catalog;
}

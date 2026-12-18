/**
 * KV copy of the Film Alley Bastrop showtimes under `movies:latest`, in the
 * same SESSION namespace the lottery and rain jobs use. The hourly cron calls
 * refreshMovies(). /movies and /api/movies read the KV copy and fetch the
 * feed live only when that copy is missing or older than MOVIES_FRESH_MS.
 * When the feed fails, the last good copy is shown with its time.
 */
import { MOVIES_KV_KEY, fetchMoviesSnapshot, hasShowtimes, isMoviesSnapshot, type MoviesSnapshot } from './movies';

/** The cron runs hourly, so a copy this young is current. */
export const MOVIES_FRESH_MS = 70 * 60 * 1000;

type KvLike = {
  get(key: string, type: 'json'): Promise<unknown>;
  put(key: string, value: string): Promise<unknown>;
};

async function kvStore(): Promise<KvLike | undefined> {
  try {
    const { sessionKv } = await import('./sessionKv');
    return sessionKv();
  } catch (error) {
    console.error('movies kv unavailable', error);
    return undefined;
  }
}

export async function readStoredMovies(): Promise<MoviesSnapshot | null> {
  try {
    const kv = await kvStore();
    if (!kv) return null;
    const value = await kv.get(MOVIES_KV_KEY, 'json');
    return isMoviesSnapshot(value) && hasShowtimes(value) ? value : null;
  } catch (error) {
    console.error('movies read failed', error);
    return null;
  }
}

async function storeMovies(snapshot: MoviesSnapshot) {
  const kv = await kvStore();
  if (!kv) return;
  try {
    await kv.put(MOVIES_KV_KEY, JSON.stringify(snapshot));
  } catch (error) {
    console.error('movies store failed', error);
  }
}

let inflight: Promise<MoviesSnapshot | null> | null = null;

/** One live fetch per isolate at a time. Stores a good result. */
function liveFetch(fetchImpl: typeof fetch, timeoutMs: number) {
  if (!inflight) {
    inflight = (async () => {
      try {
        const fresh = await fetchMoviesSnapshot(fetchImpl, { timeoutMs });
        if (fresh) await storeMovies(fresh);
        else console.error('movies fetch returned nothing usable');
        return fresh;
      } catch (error) {
        console.error('movies fetch failed', error);
        return null;
      } finally {
        inflight = null;
      }
    })();
  }
  return inflight;
}

export type CurrentMovies = {
  snapshot: MoviesSnapshot | null;
  /** True when the feed could not be reached and an older copy is shown. */
  stale: boolean;
};

/** For the page and the API: the KV copy when current, else a live fetch, else the last good copy. */
export async function currentMovies(fetchImpl: typeof fetch = fetch, now = Date.now()): Promise<CurrentMovies> {
  const stored = await readStoredMovies();
  if (stored && now - Date.parse(stored.fetchedAt) < MOVIES_FRESH_MS) return { snapshot: stored, stale: false };
  const fresh = await liveFetch(fetchImpl, 8_000);
  if (fresh) return { snapshot: fresh, stale: false };
  return { snapshot: stored, stale: Boolean(stored) };
}

/** Hourly. A failed fetch leaves the last good copy in KV. */
export async function refreshMovies(fetchImpl: typeof fetch = fetch): Promise<MoviesSnapshot | null> {
  const fresh = await liveFetch(fetchImpl, 20_000);
  return fresh ?? (await readStoredMovies());
}

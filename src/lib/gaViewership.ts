/**
 * Live Google Analytics figures for /viewership.
 * Missing credentials, a failed call, or a timeout returns the static snapshot.
 */
import { fetchGoogleAccessToken, parseServiceAccountJson } from './gaAuth.ts';
import {
  buildLiveSnapshot,
  gaDateRanges,
  staticViewershipSnapshot,
  type GaReport,
  type ViewershipSnapshot,
} from './gaReports.ts';

export const DEFAULT_GA_PROPERTY_ID = '562321903';
export const GA_CACHE_SECONDS = 30 * 60;
export const GA_CACHE_KEY = 'https://bastropia.com/__cache/ga-viewership-v1';
export const GA_KV_KEY = 'ga:viewership:v1';
export const GA_FETCH_TIMEOUT_MS = 8000;

export type GaKv = {
  get(key: string, type: 'json'): Promise<unknown>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<unknown>;
};

export type GaCache = {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
};

export type ViewershipLoadOptions = {
  serviceAccountJson?: string;
  propertyId?: string;
  now?: Date;
  fetcher?: typeof fetch;
  kv?: GaKv;
  cache?: GaCache | null;
  titles?: Record<string, string>;
  timeoutMs?: number;
};

type CachedPayload = {
  savedAt: number;
  snapshot: ViewershipSnapshot;
};

let memoryCache: CachedPayload | null = null;
let tokenCache: { token: string; expiresAt: number } | null = null;

export function resetViewershipMemory() {
  memoryCache = null;
  tokenCache = null;
}

function propertyIdOf(value: string | undefined) {
  const trimmed = (value || '').trim().replace(/^properties\//, '');
  return /^\d+$/.test(trimmed) ? trimmed : DEFAULT_GA_PROPERTY_ID;
}

function edgeCache(): GaCache | null {
  try {
    const storage = (globalThis as { caches?: { default?: GaCache } }).caches;
    return storage?.default ?? null;
  } catch {
    return null;
  }
}

function isSnapshot(value: unknown): value is ViewershipSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as ViewershipSnapshot;
  return Array.isArray(snapshot.analyticsGroups) && Array.isArray(snapshot.faqs) && typeof snapshot.summary === 'string';
}

async function readCache(options: ViewershipLoadOptions, nowMs: number): Promise<ViewershipSnapshot | null> {
  if (memoryCache && nowMs - memoryCache.savedAt < GA_CACHE_SECONDS * 1000 && memoryCache.snapshot.live) {
    return memoryCache.snapshot;
  }
  const cache = options.cache === undefined ? edgeCache() : options.cache;
  if (cache) {
    try {
      const hit = await cache.match(new Request(GA_CACHE_KEY));
      if (hit) {
        const payload = (await hit.json()) as CachedPayload;
        if (payload?.snapshot?.live && nowMs - payload.savedAt < GA_CACHE_SECONDS * 1000) {
          memoryCache = payload;
          return payload.snapshot;
        }
      }
    } catch {
      /* A cold cache still falls through. */
    }
  }
  if (options.kv) {
    try {
      const payload = (await options.kv.get(GA_KV_KEY, 'json')) as CachedPayload | null;
      if (payload?.snapshot?.live && isSnapshot(payload.snapshot) && nowMs - payload.savedAt < GA_CACHE_SECONDS * 1000) {
        memoryCache = payload;
        return payload.snapshot;
      }
    } catch {
      /* KV is optional. */
    }
  }
  return null;
}

async function writeCache(options: ViewershipLoadOptions, snapshot: ViewershipSnapshot, nowMs: number) {
  const payload: CachedPayload = { savedAt: nowMs, snapshot };
  memoryCache = payload;
  const body = JSON.stringify(payload);
  const cache = options.cache === undefined ? edgeCache() : options.cache;
  if (cache) {
    try {
      await cache.put(
        new Request(GA_CACHE_KEY),
        new Response(body, {
          headers: {
            'content-type': 'application/json',
            'cache-control': `public, max-age=${GA_CACHE_SECONDS}`,
          },
        }),
      );
    } catch {
      /* Memory cache still covers this isolate. */
    }
  }
  if (options.kv) {
    try {
      await options.kv.put(GA_KV_KEY, body, { expirationTtl: GA_CACHE_SECONDS });
    } catch {
      /* Cache API still covers this colo. */
    }
  }
}

async function gaPost(
  fetcher: typeof fetch,
  token: string,
  url: string,
  body: unknown,
  timeoutMs: number,
) {
  const response = await fetcher(url, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`GA ${response.status}`);
  return response.json();
}

async function accessToken(accountJson: string, fetcher: typeof fetch, timeoutMs: number, nowMs: number) {
  if (tokenCache && tokenCache.expiresAt > nowMs + 60_000) return tokenCache.token;
  const account = parseServiceAccountJson(accountJson);
  if (!account) throw new Error('GA service account JSON is not usable');
  const token = await fetchGoogleAccessToken(account, fetcher, timeoutMs);
  tokenCache = { token, expiresAt: nowMs + 50 * 60 * 1000 };
  return token;
}

async function fetchRealtimeUsers(
  fetcher: typeof fetch,
  token: string,
  propertyId: string,
  timeoutMs: number,
) {
  try {
    const report = (await gaPost(
      fetcher,
      token,
      `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runRealtimeReport`,
      { metrics: [{ name: 'activeUsers' }] },
      Math.min(timeoutMs, 4000),
    )) as GaReport;
    const value = Number(report.rows?.[0]?.metricValues?.[0]?.value ?? report.totals?.[0]?.metricValues?.[0]?.value);
    return Number.isFinite(value) ? value : 0;
  } catch {
    return null;
  }
}

async function fetchLiveSnapshot(options: ViewershipLoadOptions, now: Date): Promise<ViewershipSnapshot> {
  const fetcher = options.fetcher ?? fetch;
  const timeoutMs = options.timeoutMs ?? GA_FETCH_TIMEOUT_MS;
  const propertyId = propertyIdOf(options.propertyId);
  const token = await accessToken(options.serviceAccountJson || '', fetcher, timeoutMs, now.getTime());
  const ranges = gaDateRanges(now);
  const base = `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}`;

  const texasFilter = {
    andGroup: {
      expressions: [
        { filter: { fieldName: 'country', stringFilter: { matchType: 'EXACT', value: 'United States' } } },
        { filter: { fieldName: 'region', stringFilter: { matchType: 'EXACT', value: 'Texas' } } },
      ],
    },
  };

  const [batch, towns, realtime] = await Promise.all([
    gaPost(
      fetcher,
      token,
      `${base}:batchRunReports`,
      {
        requests: [
          {
            dateRanges: [ranges.allTime],
            metrics: [{ name: 'screenPageViews' }, { name: 'sessions' }, { name: 'totalUsers' }, { name: 'eventCount' }],
          },
          {
            dateRanges: [ranges.last30],
            metrics: [{ name: 'screenPageViews' }, { name: 'sessions' }, { name: 'totalUsers' }, { name: 'engagedSessions' }],
          },
          {
            dateRanges: [ranges.last30],
            dimensions: [{ name: 'sessionDefaultChannelGroup' }],
            metrics: [{ name: 'sessions' }],
            orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
          },
          {
            dateRanges: [ranges.last30],
            dimensions: [{ name: 'pagePath' }],
            metrics: [{ name: 'screenPageViews' }],
            orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
            limit: 100,
          },
          {
            dateRanges: [ranges.last30],
            metrics: [{ name: 'totalUsers' }, { name: 'sessions' }],
            dimensionFilter: texasFilter,
          },
        ],
      },
      timeoutMs,
    ) as Promise<{ reports?: GaReport[] }>,
    gaPost(
      fetcher,
      token,
      `${base}:runReport`,
      {
        dateRanges: [ranges.last30],
        dimensions: [{ name: 'city' }],
        metrics: [{ name: 'totalUsers' }],
        dimensionFilter: texasFilter,
        limit: 250,
      },
      timeoutMs,
    ) as Promise<GaReport>,
    fetchRealtimeUsers(fetcher, token, propertyId, timeoutMs),
  ]);

  const reports = batch.reports ?? [];
  if (reports.length < 5) throw new Error('GA batch incomplete');
  if (!reports[0] || !reports[1] || !reports[2] || !reports[3] || !reports[4]) throw new Error('GA batch missing a report');

  return buildLiveSnapshot({
    now,
    allTime: reports[0],
    last30: reports[1],
    channels: reports[2],
    pages: reports[3],
    texas: reports[4],
    towns,
    titles: options.titles,
    realtimeUsers: realtime,
  });
}

export async function loadViewership(options: ViewershipLoadOptions = {}): Promise<ViewershipSnapshot> {
  const fallback = staticViewershipSnapshot();
  const account = parseServiceAccountJson(options.serviceAccountJson);
  if (!account) return fallback;

  const now = options.now ?? new Date();
  try {
    const cached = await readCache(options, now.getTime());
    if (cached) {
      try {
        const fetcher = options.fetcher ?? fetch;
        const timeoutMs = options.timeoutMs ?? GA_FETCH_TIMEOUT_MS;
        const token = await accessToken(options.serviceAccountJson || '', fetcher, timeoutMs, now.getTime());
        const realtimeUsers = await fetchRealtimeUsers(fetcher, token, propertyIdOf(options.propertyId), timeoutMs);
        return { ...cached, realtimeUsers };
      } catch {
        return { ...cached, realtimeUsers: null };
      }
    }
    const live = await fetchLiveSnapshot(options, now);
    await writeCache(options, { ...live, realtimeUsers: null }, now.getTime());
    return live;
  } catch {
    return fallback;
  }
}

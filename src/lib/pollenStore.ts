/**
 * Cached pollen report. Reads SESSION KV and the Worker cache when they exist,
 * then the network. A failed fetch returns the last usable copy, or null.
 */
import {
  POLLEN_COM_CURRENT,
  POLLEN_COM_EXTENDED,
  POLLEN_FRESH_MS,
  POLLEN_KV_KEY,
  googlePollenUrl,
  isFreshReport,
  isPollenReport,
  isUsableReport,
  pollenComRequestHeaders,
  reportFromGoogle,
  reportFromPollenCom,
  type PollenReport,
} from './pollen.ts';

type KvLike = {
  get(key: string, type: 'json'): Promise<unknown>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<unknown>;
};

type EdgeCache = {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
};

const memory: { at: number; value: PollenReport | null } = { at: 0, value: null };
const CACHE_URL = 'https://bastropia.com/__cache/pollen';

function edgeCache(): EdgeCache | null {
  try {
    const storage = (globalThis as { caches?: { default?: EdgeCache } }).caches;
    return storage?.default ?? null;
  } catch {
    return null;
  }
}

async function kvStore(): Promise<KvLike | undefined> {
  try {
    const { sessionKv } = await import('./sessionKv');
    return sessionKv();
  } catch {
    return undefined;
  }
}

async function googlePollenKey() {
  try {
    const { env } = await import('cloudflare:workers');
    const fromWorker = (env as { GOOGLE_POLLEN_API_KEY?: string }).GOOGLE_POLLEN_API_KEY;
    if (fromWorker?.trim()) return fromWorker.trim();
  } catch {
    /* Node tests and the Astro build read process.env. */
  }
  const fromProcess = process.env.GOOGLE_POLLEN_API_KEY;
  return fromProcess?.trim() || '';
}

async function readKv(): Promise<PollenReport | null> {
  try {
    const kv = await kvStore();
    if (!kv) return null;
    const value = await kv.get(POLLEN_KV_KEY, 'json');
    return isPollenReport(value) ? value : null;
  } catch {
    return null;
  }
}

async function writeKv(report: PollenReport) {
  try {
    const kv = await kvStore();
    if (!kv) return;
    await kv.put(POLLEN_KV_KEY, JSON.stringify(report), { expirationTtl: 60 * 60 * 36 });
  } catch {
    /* The in-memory and edge copies still cover this isolate. */
  }
}

async function readEdge(): Promise<PollenReport | null> {
  const cache = edgeCache();
  if (!cache) return null;
  try {
    const hit = await cache.match(new Request(CACHE_URL, { method: 'GET' }));
    if (!hit) return null;
    const value = await hit.json();
    return isPollenReport(value) ? value : null;
  } catch {
    return null;
  }
}

async function writeEdge(report: PollenReport) {
  const cache = edgeCache();
  if (!cache) return;
  try {
    await cache.put(
      new Request(CACHE_URL, { method: 'GET' }),
      new Response(JSON.stringify(report), {
        headers: {
          'content-type': 'application/json',
          'cache-control': `public, max-age=${Math.round(POLLEN_FRESH_MS / 1000)}`,
        },
      }),
    );
  } catch {
    /* Memory cache still covers this isolate. */
  }
}

async function fetchJson(url: string, fetchImpl: typeof fetch, headers: Record<string, string>) {
  const response = await fetchImpl(url, {
    headers,
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`pollen ${response.status}`);
  return response.json() as Promise<unknown>;
}

async function fetchGoogle(apiKey: string, fetchImpl: typeof fetch, fetchedAt: string) {
  const payload = await fetchJson(googlePollenUrl(apiKey), fetchImpl, {
    accept: 'application/json',
    'user-agent': 'BastropiaBot/1.0 (+https://bastropia.com)',
  });
  return reportFromGoogle(payload, fetchedAt);
}

async function fetchPollenCom(fetchImpl: typeof fetch, fetchedAt: string) {
  const headers = pollenComRequestHeaders();
  const [current, extended] = await Promise.all([
    fetchJson(POLLEN_COM_CURRENT, fetchImpl, headers),
    fetchJson(POLLEN_COM_EXTENDED, fetchImpl, headers),
  ]);
  return reportFromPollenCom(current, extended, fetchedAt);
}

/** Live fetch with no cache. Used by tests and by getPollen after a miss. */
export async function fetchPollenReport(
  fetchImpl: typeof fetch = fetch,
  now = new Date(),
  apiKey = '',
): Promise<PollenReport | null> {
  const fetchedAt = now.toISOString();
  if (apiKey) {
    try {
      const google = await fetchGoogle(apiKey, fetchImpl, fetchedAt);
      if (google) return google;
    } catch {
      /* Fall through to the free source. */
    }
  }
  try {
    return await fetchPollenCom(fetchImpl, fetchedAt);
  } catch {
    return null;
  }
}

function remember(report: PollenReport | null) {
  memory.at = Date.now();
  memory.value = report;
  return report;
}

/**
 * Cached reading for the page, the card API, and /metrics.
 * Does not throw. A miss after a failed fetch returns null.
 */
export async function getPollen(fetchImpl: typeof fetch = fetch, now = new Date()): Promise<PollenReport | null> {
  if (memory.value && isFreshReport(memory.value, now) && now.getTime() - memory.at <= POLLEN_FRESH_MS) {
    return memory.value;
  }

  const cached = (await readEdge()) ?? (await readKv());
  if (cached && isFreshReport(cached, now)) return remember(cached);

  const live = await fetchPollenReport(fetchImpl, now, await googlePollenKey());
  if (live) {
    remember(live);
    await Promise.all([writeEdge(live), writeKv(live)]);
    return live;
  }

  if (cached && isUsableReport(cached, now)) return remember(cached);
  if (memory.value && isUsableReport(memory.value, now)) return memory.value;
  return remember(null);
}

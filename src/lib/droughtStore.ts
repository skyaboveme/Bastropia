import {
  DROUGHT_FRESH_MS,
  KBDI_QUERY,
  isDroughtReport,
  isFreshDrought,
  isUsableDrought,
  parseKbdi,
  parseUsdm,
  usdmApiUrl,
  type DroughtReport,
} from './drought.ts';

type EdgeCache = {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
};

const memory: { at: number; value: DroughtReport | null } = { at: 0, value: null };
const CACHE_URL = 'https://bastropia.com/__cache/drought';
const FETCH_HEADERS = {
  accept: 'application/json',
  'user-agent': 'BastropiaBot/1.0 (+https://bastropia.com)',
};

function edgeCache(): EdgeCache | null {
  try {
    const storage = (globalThis as { caches?: { default?: EdgeCache } }).caches;
    return storage?.default ?? null;
  } catch {
    return null;
  }
}

async function readEdge(): Promise<DroughtReport | null> {
  const cache = edgeCache();
  if (!cache) return null;
  try {
    const hit = await cache.match(new Request(CACHE_URL, { method: 'GET' }));
    if (!hit) return null;
    const value = await hit.json();
    return isDroughtReport(value) ? value : null;
  } catch {
    return null;
  }
}

async function writeEdge(report: DroughtReport) {
  const cache = edgeCache();
  if (!cache) return;
  try {
    await cache.put(
      new Request(CACHE_URL, { method: 'GET' }),
      new Response(JSON.stringify(report), {
        headers: {
          'content-type': 'application/json',
          'cache-control': `public, max-age=${Math.round(DROUGHT_FRESH_MS / 1000)}`,
        },
      }),
    );
  } catch {
    /* Memory cache still covers this isolate. */
  }
}

async function fetchJson(url: string, fetchImpl: typeof fetch) {
  const response = await fetchImpl(url, {
    headers: FETCH_HEADERS,
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`drought ${response.status}`);
  return response.json() as Promise<unknown>;
}

export async function fetchDroughtReport(fetchImpl: typeof fetch = fetch, now = new Date()): Promise<DroughtReport | null> {
  const fetchedAt = now.toISOString();
  const [usdmResult, kbdiResult] = await Promise.allSettled([
    fetchJson(usdmApiUrl(now), fetchImpl),
    fetchJson(KBDI_QUERY, fetchImpl),
  ]);
  const usdm = usdmResult.status === 'fulfilled' ? parseUsdm(usdmResult.value) : null;
  const kbdi = kbdiResult.status === 'fulfilled' ? parseKbdi(kbdiResult.value) : null;
  if (!usdm && !kbdi) return null;
  return { fetchedAt, usdm, kbdi };
}

function remember(report: DroughtReport | null) {
  memory.at = Date.now();
  memory.value = report;
  return report;
}

export async function getDrought(fetchImpl: typeof fetch = fetch, now = new Date()): Promise<DroughtReport | null> {
  if (memory.value && isFreshDrought(memory.value, now) && now.getTime() - memory.at <= DROUGHT_FRESH_MS) {
    return memory.value;
  }
  const cached = await readEdge();
  if (cached && isFreshDrought(cached, now)) return remember(cached);

  const live = await fetchDroughtReport(fetchImpl, now);
  if (live) {
    remember(live);
    await writeEdge(live);
    return live;
  }
  if (cached && isUsableDrought(cached, now)) return remember(cached);
  if (memory.value && isUsableDrought(memory.value, now)) return memory.value;
  return remember(null);
}

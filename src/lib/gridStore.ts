/**
 * Cached ERCOT grid reading. Edge cache first, then the network.
 * A failed fetch returns the last usable copy, or null.
 */
import {
  ERCOT_PRC_URL,
  ERCOT_SUPPLY_URL,
  GRID_FRESH_MS,
  isFreshGrid,
  isGridReport,
  isUsableGrid,
  reportFromErcot,
  type GridReport,
} from './grid.ts';

type EdgeCache = {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
};

const memory: { at: number; value: GridReport | null } = { at: 0, value: null };
const CACHE_URL = 'https://bastropia.com/__cache/grid';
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

async function readEdge(): Promise<GridReport | null> {
  const cache = edgeCache();
  if (!cache) return null;
  try {
    const hit = await cache.match(new Request(CACHE_URL, { method: 'GET' }));
    if (!hit) return null;
    const value = await hit.json();
    return isGridReport(value) ? value : null;
  } catch {
    return null;
  }
}

async function writeEdge(report: GridReport) {
  const cache = edgeCache();
  if (!cache) return;
  try {
    await cache.put(
      new Request(CACHE_URL, { method: 'GET' }),
      new Response(JSON.stringify(report), {
        headers: {
          'content-type': 'application/json',
          'cache-control': `public, max-age=${Math.round(GRID_FRESH_MS / 1000)}`,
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
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`ercot ${response.status}`);
  return response.json() as Promise<unknown>;
}

export async function fetchGridReport(fetchImpl: typeof fetch = fetch, now = new Date()): Promise<GridReport | null> {
  const fetchedAt = now.toISOString();
  try {
    const [prc, supply] = await Promise.all([fetchJson(ERCOT_PRC_URL, fetchImpl), fetchJson(ERCOT_SUPPLY_URL, fetchImpl)]);
    return reportFromErcot(prc, supply, fetchedAt);
  } catch {
    return null;
  }
}

function remember(report: GridReport | null) {
  memory.at = Date.now();
  memory.value = report;
  return report;
}

export async function getGrid(fetchImpl: typeof fetch = fetch, now = new Date()): Promise<GridReport | null> {
  if (memory.value && isFreshGrid(memory.value, now) && now.getTime() - memory.at <= GRID_FRESH_MS) {
    return memory.value;
  }

  const cached = await readEdge();
  if (cached && isFreshGrid(cached, now)) return remember(cached);

  const live = await fetchGridReport(fetchImpl, now);
  if (live) {
    remember(live);
    await writeEdge(live);
    return live;
  }

  if (cached && isUsableGrid(cached, now)) return remember(cached);
  if (memory.value && isUsableGrid(memory.value, now)) return memory.value;
  return remember(null);
}

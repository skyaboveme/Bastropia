import { env } from 'cloudflare:workers';
import type { SessionKv } from './sessionKv.ts';
import { LCRA_SITES_URL, RAIN_KV_KEY, isRainReport, rainReportFromSites, type RainReport } from './rainReport.ts';

function kv() {
  return (env as { SESSION?: SessionKv }).SESSION;
}

export async function readRainReport(): Promise<RainReport | null> {
  const store = kv();
  if (!store) return null;
  try {
    const value = await store.get(RAIN_KV_KEY, 'json');
    return isRainReport(value) ? value : null;
  } catch {
    return null;
  }
}

/** One LCRA request. A failure leaves the last good copy in KV. */
export async function refreshRainReport(fetchImpl: typeof fetch = fetch, now = new Date()) {
  const previous = await readRainReport();
  try {
    const response = await fetchImpl(LCRA_SITES_URL, {
      headers: {
        accept: 'application/json',
        'user-agent': 'Bastropia/rain (https://bastropia.com)',
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return previous;
    const body = (await response.json()) as unknown;
    if (!Array.isArray(body)) return previous;
    const report = rainReportFromSites(body, now.toISOString());
    if (!report.gauges.length) return previous;
    const store = kv();
    if (store) await store.put(RAIN_KV_KEY, JSON.stringify(report));
    return report;
  } catch {
    return previous;
  }
}

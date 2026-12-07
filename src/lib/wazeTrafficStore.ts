import { env } from 'cloudflare:workers';
import type { SessionKv } from './sessionKv.ts';
import { WAZERUN_KV_KEY, isWazeSnapshot, refreshWazeResult, type WazeSnapshot } from './wazeTraffic.ts';

function trafficKv() {
  return (env as { TRAFFIC?: SessionKv }).TRAFFIC;
}

function apifyToken() {
  return ((env as { APIFY_TOKEN?: string }).APIFY_TOKEN || '').trim();
}

export async function readWazeSnapshot(): Promise<WazeSnapshot | null> {
  const kv = trafficKv();
  if (!kv) return null;
  try {
    const value = await kv.get(WAZERUN_KV_KEY, 'json');
    return isWazeSnapshot(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Cron path. Page requests never call this. A missing token or a failed Apify
 * run leaves the last good KV copy in place.
 */
export async function refreshWazeTraffic(options: { force?: boolean; now?: Date } = {}) {
  const previous = await readWazeSnapshot();
  const result = await refreshWazeResult({
    token: apifyToken(),
    now: options.now,
    force: options.force,
    previous,
  });
  if (result.ran && result.snapshot) {
    const kv = trafficKv();
    if (kv) await kv.put(WAZERUN_KV_KEY, JSON.stringify(result.snapshot));
  }
  return result;
}

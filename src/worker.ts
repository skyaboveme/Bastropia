import { handle } from '@astrojs/cloudflare/handler';
import { runAlertWatch } from './lib/alertWatch';
import { expireFeaturedCompListings, type OfferDb } from './lib/featuredCompOffer';
import { runWeatherPush } from './lib/pushAlertRun';
import { refreshDailyVideo } from './lib/dailyVideo';
import { refreshBccEvents, runWithEventsSource, type EventsSourceMode } from './lib/eventSource';
import { HEB_CRON, refreshHebWeekly } from './lib/hebWeekly';
import { RAIN_CRON } from './lib/rainReport';
import { refreshLottery } from './lib/lotteryStore';
import { refreshMovies } from './lib/moviesStore';
import { refreshRainReport } from './lib/rainStore';
import { WAZERUN_CRON } from './lib/wazeTraffic';
import { refreshWazeTraffic } from './lib/wazeTrafficStore';
import type { SessionKv } from './lib/sessionKv';
import {
  HOME_FRESH_SECONDS,
  HOME_STALE_SECONDS,
  PAGE_FRESH_SECONDS,
  PAGE_STALE_SECONDS,
  cacheAgeState,
  cacheControl,
  cacheKind,
  cookieValue,
  eventCacheUrl,
  homeCacheUrl,
  storeControl,
  variesByTown,
} from './lib/homeCache';
import { APEX_HOST, HSTS_HEADER, canonicalRedirect } from './lib/httpsRedirect';
import { normalizedPath } from './lib/siteRedirects';
import { chosenTown, legacyTownCookie, townCookie } from './lib/townChoice';

const SECURITY_HEADERS: Record<string, string> = {
  'Strict-Transport-Security': HSTS_HEADER,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self), notifications=(self)',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
};

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(key)) headers.set(key, value);
  }
  const type = headers.get('content-type') ?? '';
  if (type.includes('text/html')) {
    headers.append('Link', `<https://${APEX_HOST}/llms.txt>; rel="describedby"; type="text/plain"`);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

type CachePolicy = {
  fresh: number;
  stale: number;
  varyCookie: boolean;
  key: Request;
};

function deployVersion(env: Env) {
  const id = (env as { CF_VERSION_METADATA?: { id?: string } }).CF_VERSION_METADATA?.id;
  return typeof id === 'string' ? id : '';
}

function policyFor(request: Request, version: string): CachePolicy | null {
  if (request.method !== 'GET') return null;
  const url = new URL(request.url);
  const kind = cacheKind(url.pathname);
  if (!kind) return null;
  const varyCookie = kind === 'home' || variesByTown(url.pathname);
  const cookies = request.headers.get('cookie');
  const town = varyCookie ? chosenTown(cookieValue(cookies, townCookie), cookieValue(cookies, legacyTownCookie)) : '';
  const href = kind === 'home' ? homeCacheUrl(request.url, town, version) : eventCacheUrl(request.url, town, version);
  const fresh = kind === 'home' ? HOME_FRESH_SECONDS : PAGE_FRESH_SECONDS;
  const stale = kind === 'home' ? HOME_STALE_SECONDS : PAGE_STALE_SECONDS;
  return { fresh, stale, varyCookie, key: new Request(href, { method: 'GET' }) };
}

function cacheableHtml(response: Response) {
  if (response.status !== 200) return false;
  const type = response.headers.get('content-type') ?? '';
  return type.includes('text/html');
}

async function storeCached(policy: CachePolicy, response: Response, ctx: ExecutionContext) {
  const setCookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
  const headers = new Headers(response.headers);
  headers.delete('set-cookie');
  headers.set('Cache-Control', storeControl(policy.fresh, policy.stale));
  headers.set('x-cached-at', String(Date.now()));
  const body = await response.arrayBuffer();
  const stored = new Response(body, { status: 200, headers });
  ctx.waitUntil(
    caches.default.put(policy.key, stored).catch((error) => {
      console.error('page cache store failed', error);
    }),
  );
  const client = new Headers(headers);
  client.set('Cache-Control', cacheControl(policy.fresh, policy.stale));
  if (policy.varyCookie) client.set('Vary', 'Cookie');
  client.set('x-edge-cache', 'MISS');
  const out = new Response(body, { status: 200, headers: client });
  for (const cookie of setCookies) out.headers.append('set-cookie', cookie);
  return out;
}

function clientCache(response: Response, policy: CachePolicy, state: 'fresh' | 'stale') {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', cacheControl(policy.fresh, policy.stale));
  if (policy.varyCookie) headers.set('Vary', 'Cookie');
  else headers.delete('Vary');
  headers.set('x-edge-cache', state === 'fresh' ? 'HIT' : 'STALE');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function fillCached(request: Request, env: Env, ctx: ExecutionContext, policy: CachePolicy) {
  const rendered = withSecurityHeaders(await handle(request, env, ctx));
  if (!cacheableHtml(rendered)) return rendered;
  return storeCached(policy, rendered, ctx);
}

async function cachedPage(request: Request, env: Env, ctx: ExecutionContext, policy: CachePolicy) {
  const bypass = /no-cache|no-store/i.test(request.headers.get('cache-control') ?? '');
  if (!bypass) {
    try {
      const hit = await caches.default.match(policy.key);
      const cachedAt = Number(hit?.headers.get('x-cached-at') ?? '');
      const state = hit ? cacheAgeState(cachedAt, Date.now(), policy.fresh, policy.stale) : 'expired';
      if (hit && (state === 'fresh' || state === 'stale')) {
        if (state === 'stale') {
          const refresh = request.clone();
          ctx.waitUntil(
            fillCached(refresh, env, ctx, policy).catch((error) => {
              console.error('page cache refresh failed', error);
            }),
          );
        }
        return clientCache(hit, policy, state);
      }
    } catch (error) {
      console.error('page cache read failed', error);
    }
  }
  return fillCached(request, env, ctx, policy);
}

const WARM_PATHS = ['/', '/events', '/this-weekend', '/now'];

async function warmCachedPages(env: Env, ctx: ExecutionContext) {
  const origin = `https://${APEX_HOST}`;
  const version = deployVersion(env);
  for (const path of WARM_PATHS) {
    try {
      const request = new Request(`${origin}${path}`, { method: 'GET' });
      const policy = policyFor(request, version);
      if (!policy) continue;
      await fillCached(request, env, ctx, policy);
    } catch (error) {
      console.error('page warm failed', path, error);
    }
  }
}

/** Local preview keeps its own host. Production folds the path in canonicalRedirect. */
function sameHostPathRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  const path = normalizedPath(url.pathname);
  if (path === url.pathname) return null;
  url.pathname = path;
  return new Response(null, { status: 301, headers: { Location: url.toString() } });
}

function eventsMode(env: unknown): EventsSourceMode {
  return (env as { EVENTS_SOURCE?: string }).EVENTS_SOURCE === 'bcc' ? 'bcc' : 'local';
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const redirect = canonicalRedirect(request) ?? sameHostPathRedirect(request);
    if (redirect) return redirect;
    return runWithEventsSource(eventsMode(env), () => render(request, env, ctx));
  },

  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    if (controller.cron === '*/5 * * * *') {
      ctx.waitUntil(
        runWeatherPush().catch((error) => {
          console.error('weather push failed', error);
        }),
      );
      return;
    }
    if (controller.cron === RAIN_CRON) {
      ctx.waitUntil(
        refreshRainReport().catch((error) => {
          console.error('rain refresh failed', error);
        }),
      );
      // Texas Lottery: hourly is enough. Draws are at 10:12 p.m. CT and post within the hour.
      ctx.waitUntil(
        refreshLottery().catch((error) => {
          console.error('lottery refresh failed', error);
        }),
      );
      // Film Alley Bastrop showtimes. /movies also fetches live when this copy is old.
      ctx.waitUntil(
        refreshMovies().catch((error) => {
          console.error('movies refresh failed', error);
        }),
      );
      return;
    }
    if (controller.cron === WAZERUN_CRON) {
      ctx.waitUntil(
        refreshWazeTraffic().catch((error) => {
          console.error('waze traffic refresh failed', error);
        }),
      );
      return;
    }
    if (controller.cron === HEB_CRON) {
      ctx.waitUntil(
        refreshHebWeekly().catch((error) => {
          console.error('heb weekly refresh failed', error);
        }),
      );
      return;
    }
    ctx.waitUntil(
      runAlertWatch().catch((error) => {
        console.error('alert watch failed', error);
      }),
    );
    ctx.waitUntil(
      (async () => {
        const db = (env as { DB?: OfferDb }).DB;
        if (!db) return;
        await expireFeaturedCompListings(db, new Date().toISOString());
      })().catch((error) => {
        console.error('featured complimentary expiry failed', error);
      }),
    );
    ctx.waitUntil(
      refreshDailyVideo().catch((error) => {
        console.error('daily video refresh failed', error);
      }),
    );
    ctx.waitUntil(
      (async () => {
        try {
          await refreshBccEvents({ kv: (env as { SESSION?: SessionKv }).SESSION });
        } catch (error) {
          console.error('bcc events refresh failed', error);
        }
        try {
          await runWithEventsSource(eventsMode(env), () => warmCachedPages(env, ctx));
        } catch (error) {
          console.error('page warm failed', error);
        }
      })(),
    );
  },
};

const publicTypes: Record<string, string> = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

/**
 * In dev, the site 404 route matches before the ASSETS fallback, so files in
 * public/ never leave the worker. Ask the asset binding directly.
 */
async function devPublicFile(request: Request, env: Env): Promise<Response | null> {
  if (!import.meta.env.DEV || request.method !== 'GET') return null;
  const url = new URL(request.url);
  const ext = url.pathname.slice(url.pathname.lastIndexOf('.')).toLowerCase();
  if (!publicTypes[ext] || url.pathname.includes('..')) return null;
  const assets = (env as { ASSETS?: { fetch(input: Request | string): Promise<Response> } }).ASSETS;
  if (!assets) return null;
  const asset = await assets.fetch(request);
  if (asset.status === 404) return null;
  return asset;
}

/** Badge files are meant to be hotlinked. Keep them cacheable and readable from other origins. */
function withBadgeAssetHeaders(request: Request, response: Response): Response {
  const path = new URL(request.url).pathname;
  if (!path.startsWith('/badge/')) return response;
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'public, max-age=2592000, stale-while-revalidate=31536000');
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function render(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (request.method === 'OPTIONS' && path.startsWith('/badge/')) {
    return withSecurityHeaders(
      new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
          'Access-Control-Max-Age': '86400',
        },
      }),
    );
  }
  const localFile = await devPublicFile(request, env);
  if (localFile) return withBadgeAssetHeaders(request, localFile);
  if (request.method === 'GET') {
    const policy = policyFor(request, deployVersion(env));
    if (policy) return cachedPage(request, env, ctx, policy);
  }

  const response = await handle(request, env, ctx);
  return withBadgeAssetHeaders(request, withSecurityHeaders(response));
}

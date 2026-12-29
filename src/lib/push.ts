import { buildPushPayload } from '@block65/webcrypto-web-push';
import { bearerMatches } from './claimKit.ts';
import { vapidPublicKey, vapidSubject as fallbackSubject } from '../data/push.ts';

export type PushTopic = 'morning' | 'breaking';

export type PushTopics = {
  morningDaily: boolean;
  breaking: boolean;
};

const SUB_PREFIX = 'push:sub:';
const SENT_PREFIX = 'push:sent:';
const MAX_BODY = 10_000;
const TTL_SECONDS = 12 * 60 * 60;
const SITE_HOSTS = new Set(['bastropia.com', 'www.bastropia.com']);

export type PushSubscriptionRecord = {
  endpoint: string;
  expirationTime: number | null;
  keys: { p256dh: string; auth: string };
  topics: PushTopics;
};

export type PushNote = {
  id: string;
  title: string;
  body: string;
  url: string;
  topic: PushTopic;
};

export type PushStore = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
};

export type PublishResult =
  | { ok: true; duplicate: true }
  | { ok: true; duplicate: false; sent: number; removed: number; failed: number }
  | { ok: false; error: 'config' | 'note' };

function bytesOf(value: string) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  try {
    return Buffer.from(padded + pad, 'base64');
  } catch {
    return Buffer.alloc(0);
  }
}

function isBase64Key(value: string, bytes: number) {
  if (!/^[A-Za-z0-9_-]{8,200}$/.test(value)) return false;
  return bytesOf(value).length === bytes;
}

export function subscriptionKey(hash: string) {
  return `${SUB_PREFIX}${hash}`;
}

export function sentKey(id: string) {
  return `${SENT_PREFIX}${id}`;
}

export async function endpointHash(endpoint: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function parseSubscription(value: unknown): PushSubscriptionRecord | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as { endpoint?: unknown; expirationTime?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof record.endpoint !== 'string' || record.endpoint.length > 2000) return null;
  let url: URL;
  try {
    url = new URL(record.endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  const p256dh = record.keys?.p256dh;
  const auth = record.keys?.auth;
  if (typeof p256dh !== 'string' || typeof auth !== 'string') return null;
  if (!isBase64Key(p256dh, 65) || !isBase64Key(auth, 16)) return null;
  const expiration = record.expirationTime;
  return {
    endpoint: url.toString(),
    expirationTime: typeof expiration === 'number' && Number.isFinite(expiration) ? expiration : null,
    keys: { p256dh, auth },
    topics: parsePushTopics(value),
  };
}

export function parsePushTopics(value: unknown): PushTopics {
  const record = value && typeof value === 'object' ? (value as { topics?: unknown; morningDaily?: unknown; breaking?: unknown }) : {};
  const nested = record.topics && typeof record.topics === 'object' ? (record.topics as { morningDaily?: unknown; breaking?: unknown; morning?: unknown }) : record;
  const morning = nested.morningDaily ?? nested.morning;
  const breaking = nested.breaking;
  const morningDaily = morning === false || morning === 0 || morning === '0' ? false : true;
  const wantsBreaking = breaking === false || breaking === 0 || breaking === '0' ? false : true;
  if (!morningDaily && !wantsBreaking) return { morningDaily: true, breaking: true };
  return { morningDaily, breaking: wantsBreaking };
}

export function parsePushTopic(value: unknown): PushTopic {
  const topic = String(value ?? '').trim().toLowerCase();
  if (topic === 'morning' || topic === 'morning-daily' || topic === 'daily') return 'morning';
  return 'breaking';
}

export function subscriptionWantsTopic(subscription: PushSubscriptionRecord, topic: PushTopic) {
  return topic === 'morning' ? subscription.topics.morningDaily : subscription.topics.breaking;
}

/** A same-site path, or a bastropia.com URL reduced to that path. */
export function notificationPath(value: string) {
  const trimmed = value.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    try {
      const url = new URL(trimmed, 'https://bastropia.com');
      if (url.origin !== 'https://bastropia.com') return null;
      return `${url.pathname}${url.search}${url.hash}`;
    } catch {
      return null;
    }
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' || !SITE_HOSTS.has(url.hostname)) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export function parsePushNote(value: unknown): PushNote | null {
  if (!value || typeof value !== 'object') return null;
  const note = value as { id?: unknown; title?: unknown; body?: unknown; url?: unknown; topic?: unknown };
  const id = typeof note.id === 'string' && note.id.trim() ? note.id.trim() : `desk:${Date.now()}`;
  if (!/^[A-Za-z0-9][A-Za-z0-9:_-]{0,100}$/.test(id)) return null;
  if (typeof note.title !== 'string') return null;
  const title = note.title.trim();
  if (!title || title.length > 120) return null;
  const body = typeof note.body === 'string' ? note.body.trim() : '';
  if (body.length > 240) return null;
  if (typeof note.url !== 'string') return null;
  const url = notificationPath(note.url);
  if (!url) return null;
  return { id, title, body, url, topic: parsePushTopic(note.topic) };
}

export function pushAuthorized(header: string | null, token: string) {
  if (!token) return false;
  return bearerMatches(header, token);
}

async function readSubscription(store: PushStore, key: string) {
  const raw = await store.get(key);
  if (!raw) return null;
  try {
    return parseSubscription(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function saveSubscription(store: PushStore, subscription: PushSubscriptionRecord) {
  const hash = await endpointHash(subscription.endpoint);
  await store.put(subscriptionKey(hash), JSON.stringify(subscription));
  return hash;
}

export async function removeSubscription(store: PushStore, endpoint: string) {
  const hash = await endpointHash(endpoint);
  await store.delete(subscriptionKey(hash));
}

async function mapPool<T>(items: T[], limit: number, run: (item: T) => Promise<void>) {
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const current = items[index];
      index += 1;
      await run(current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
}

export async function publishPush(
  note: PushNote,
  store: PushStore,
  options: { vapidPrivateKey: string; vapidPublicKey?: string; vapidSubject?: string; fetchImpl?: typeof fetch },
): Promise<PublishResult> {
  const parsed = parsePushNote(note);
  if (!parsed) return { ok: false, error: 'note' };
  const privateKey = options.vapidPrivateKey.trim();
  const publicKey = (options.vapidPublicKey || vapidPublicKey).trim();
  if (!privateKey || !publicKey) return { ok: false, error: 'config' };
  if (await store.get(sentKey(parsed.id))) return { ok: true, duplicate: true };
  await store.put(sentKey(parsed.id), new Date().toISOString());
  const keys = await store.list(SUB_PREFIX);
  const fetchImpl = options.fetchImpl ?? fetch;
  let sent = 0;
  let removed = 0;
  let failed = 0;
  await mapPool(keys, 8, async (key) => {
    const subscription = await readSubscription(store, key);
    if (!subscription) {
      await store.delete(key);
      removed += 1;
      return;
    }
    if (!subscriptionWantsTopic(subscription, parsed.topic)) return;
    try {
      const payload = await buildPushPayload(
        {
          data: { title: parsed.title, body: parsed.body, url: parsed.url },
          options: { ttl: TTL_SECONDS, urgency: 'normal' },
        },
        { ...subscription, expirationTime: subscription.expirationTime },
        { subject: (options.vapidSubject || fallbackSubject).trim(), publicKey, privateKey },
      );
      const response = await fetchImpl(subscription.endpoint, {
        method: 'POST',
        headers: payload.headers,
        body: payload.body,
        signal: AbortSignal.timeout(12_000),
      });
      if (response.status === 404 || response.status === 410) {
        await store.delete(key);
        removed += 1;
        return;
      }
      if (response.ok || response.status === 201) {
        sent += 1;
        return;
      }
      failed += 1;
    } catch (error) {
      console.error('push delivery failed', error);
      failed += 1;
    }
  });
  return { ok: true, duplicate: false, sent, removed, failed };
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

async function readJson(request: Request) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_BODY) return { error: json({ ok: false, error: 'size' }, 413) };
  try {
    return { value: await request.json() };
  } catch {
    return { error: json({ ok: false, error: 'body' }, 400) };
  }
}

export async function handleSubscribe(request: Request, store: PushStore | undefined) {
  if (!store) return json({ ok: false, error: 'config' }, 503);
  const body = await readJson(request);
  if (body.error) return body.error;
  const subscription = parseSubscription(body.value);
  if (!subscription) return json({ ok: false, error: 'subscription' }, 400);
  await saveSubscription(store, subscription);
  return json({ ok: true });
}

export async function handleUnsubscribe(request: Request, store: PushStore | undefined) {
  if (!store) return json({ ok: false, error: 'config' }, 503);
  const body = await readJson(request);
  if (body.error) return body.error;
  const subscription = parseSubscription(body.value);
  const endpoint = subscription?.endpoint ?? (body.value && typeof body.value === 'object' ? (body.value as { endpoint?: unknown }).endpoint : undefined);
  if (typeof endpoint !== 'string') return json({ ok: false, error: 'subscription' }, 400);
  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:') return json({ ok: false, error: 'subscription' }, 400);
    await removeSubscription(store, url.toString());
  } catch {
    return json({ ok: false, error: 'subscription' }, 400);
  }
  return json({ ok: true });
}

export function pushSendAuthorized(header: string | null, tokens: string[]) {
  return tokens.some((token) => token && pushAuthorized(header, token));
}

export async function handleSend(
  request: Request,
  store: PushStore | undefined,
  token: string | string[],
  vapidPrivateKey: string,
  vapidPublicKeyValue?: string,
  vapidSubjectValue?: string,
) {
  const tokens = Array.isArray(token) ? token : [token];
  if (!pushSendAuthorized(request.headers.get('authorization'), tokens)) return json({ ok: false, error: 'auth' }, 401);
  if (!store || !vapidPrivateKey.trim()) return json({ ok: false, error: 'config' }, 503);
  const body = await readJson(request);
  if (body.error) return body.error;
  const note = parsePushNote(body.value);
  if (!note) return json({ ok: false, error: 'note' }, 400);
  const result = await publishPush(note, store, {
    vapidPrivateKey,
    vapidPublicKey: vapidPublicKeyValue,
    vapidSubject: vapidSubjectValue,
  });
  if (!result.ok) return json({ ok: false, error: result.error }, result.error === 'config' ? 503 : 400);
  return json(result);
}

/**
 * Events come from the local Markdown collection, or from Bastrop County Calendar.
 *
 * EVENTS_SOURCE is `local` (default) or `bcc`. The 15-minute cron stores a
 * successful public-feed response in KV under `bcc:events`. A failed fetch
 * leaves that copy in place. When the flag is `bcc` and KV has no usable
 * copy, pages keep the local collection. Desk listings whose source is a
 * Bastropia story stay on the calendar when the feed has no match.
 *
 * BCC datetimes are America/Chicago wall times unless they carry an offset.
 * categoryKey uses BCC's normalized vocabulary. Tier mapping:
 * sponsored, premium, the featured flag, or pinned -> featured;
 * a tier named featured with neither flag -> spotlight;
 * free and anything else -> community.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { categories, cities, type Category, type City, type Tier } from '../data/taxonomy.ts';
import type { ListedEvent } from './events.ts';
import { hasEnded } from './events.ts';
import { eventNode, linkList } from './schema.ts';
import type { SessionKv } from './sessionKv.ts';
import { chicagoParts, eventKey } from './time.ts';

declare const __EVENTS_SOURCE_BUILD__: string;
declare const __BCC_EVENTS_FIXTURE_JSON__: string;

function compileTimeValue(read: () => string): string {
  try {
    return read();
  } catch {
    return '';
  }
}

export type EventsSourceMode = 'local' | 'bcc';
export type EventSourceKind = 'local' | 'bcc';

export const BCC_ORIGIN = 'https://bastropcountycalendar.com';
export const BCC_EVENTS_FEED = `${BCC_ORIGIN}/api/public/events?from=&to=&since=`;
export const BCC_EVENTS_KV_KEY = 'bcc:events';
const SOURCE_LABEL = 'Bastrop County Calendar';

const sourceStore = new AsyncLocalStorage<EventsSourceMode>();

export function runWithEventsSource<T>(mode: EventsSourceMode, fn: () => T): T {
  return sourceStore.run(mode, fn);
}

let fileMode: EventsSourceMode | undefined;

function modeFromValue(value: string | undefined): EventsSourceMode | undefined {
  if (value === 'bcc' || value === 'local') return value;
  return undefined;
}

function modeFromWranglerFile(): EventsSourceMode {
  if (fileMode) return fileMode;
  try {
    const text = readFileSync(`${process.cwd()}/wrangler.jsonc`, 'utf8');
    const match = text.match(/"EVENTS_SOURCE"\s*:\s*"(local|bcc)"/);
    fileMode = match?.[1] === 'bcc' ? 'bcc' : 'local';
  } catch {
    fileMode = 'local';
  }
  return fileMode;
}

/**
 * The request binding wins. Otherwise the shell (so a build can mock the feed),
 * then process.env, then wrangler.jsonc. Anything else is local.
 */
export function eventsSourceMode(): EventsSourceMode {
  const scoped = sourceStore.getStore();
  if (scoped) return scoped;
  return (
    modeFromValue(compileTimeValue(() => __EVENTS_SOURCE_BUILD__)) ??
    modeFromValue(process.env.EVENTS_SOURCE) ??
    modeFromWranglerFile()
  );
}

export interface BccPublicEvent {
  id: string;
  slug: string;
  url: string;
  title: string;
  summary: string;
  description: string;
  start: string;
  end: string | null;
  allDay: boolean;
  recurrence: string;
  venue: string;
  address: string;
  locationUrl: string | null;
  town: string;
  category: string;
  categoryKey: string;
  tags: string[];
  cost: string | null;
  image: string | null;
  eventUrl: string | null;
  tier: string;
  featured: boolean;
  pinned: boolean;
  status: string;
  updatedAt: string | null;
}

export interface BccOmittedEvent {
  id: string;
  reason: string;
}

export interface StoredBccFeed {
  fetchedAt: string;
  events: BccPublicEvent[];
  omitted: BccOmittedEvent[];
}

const categoryFromKey: Record<string, Category> = {
  food: 'food',
  family: 'family',
  outdoors: 'outdoors',
  community: 'community',
  music: 'music',
  markets: 'markets',
  arts: 'arts',
  education: 'education',
  health: 'health',
  civic: 'government',
  government: 'government',
  faith: 'community',
  other: 'community',
};

export function mapCategory(categoryKey: string): Category {
  const key = categoryKey.trim().toLowerCase();
  if (categoryFromKey[key]) return categoryFromKey[key];
  if ((categories as readonly string[]).includes(key)) return key as Category;
  return 'community';
}

export function mapTown(town: string): City {
  const needle = town.trim().toLowerCase();
  return cities.find((city) => city.toLowerCase() === needle) ?? 'Countywide';
}

/** sponsored/premium, or the featured or pinned flag, outrank a tier named featured. */
export function mapTier(event: { tier?: string | null; featured?: boolean; pinned?: boolean }): Tier {
  const tier = (event.tier ?? '').trim().toLowerCase();
  if (tier === 'sponsored' || tier === 'premium' || event.featured || event.pinned) return 'featured';
  if (tier === 'featured') return 'spotlight';
  return 'community';
}

export function isBccEventUrl(value?: string | null): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();
    return url.protocol === 'https:' && host === 'bastropcountycalendar.com' && url.pathname.startsWith('/events/');
  } catch {
    return false;
  }
}

export function eventHref(event: { id: string; data: { sourceUrl?: string | null } }, _source: EventSourceKind): string {
  return `/events/${event.id}`;
}

/** Match a Bastropia id or a Bastrop County Calendar slug to the listing we serve. */
export function listedEventFor(events: ListedEvent[], value: string): ListedEvent | undefined {
  const needle = value.trim();
  if (!needle) return undefined;
  const exact = events.find((event) => event.id === needle);
  if (exact) return exact;
  const slug = needle.toLowerCase().replace(/\/+$/, '');
  return events.find((event) => {
    const source = event.data.sourceUrl;
    if (!source) return slugMatches(event.id, slug);
    try {
      const path = new URL(source).pathname.replace(/\/+$/, '');
      return path === `/events/${slug}` || path.endsWith(`/${slug}`) || slugMatches(event.id, slug);
    } catch {
      return slugMatches(event.id, slug);
    }
  });
}

export function eventListingNodes(name: string, events: ListedEvent[], source: EventSourceKind) {
  const list = linkList(
    name,
    events.map((event) => ({ name: event.data.title, path: eventHref(event, source) })),
  );
  return [list, ...events.map((event) => eventNode(event, eventHref(event, source)))];
}

export function bccSubmitHref(content: string): string {
  const url = new URL('/events/submit', BCC_ORIGIN);
  url.searchParams.set('utm_source', 'bastropia');
  url.searchParams.set('utm_medium', 'referral');
  url.searchParams.set('utm_campaign', 'add-event');
  url.searchParams.set('utm_content', content);
  return url.toString();
}

/** Event submissions stay on Bastropia. BCC remains the feed, not the form. */
export function addEventHref(_content: string): string {
  return '/submit';
}

/** Naive values are America/Chicago wall times. Offset values are real instants. */
export function chicagoWallToDate(value: string): Date | null {
  const raw = value.trim();
  if (!raw) return null;
  if (/[zZ]$/.test(raw) || /[+-]\d{2}:?\d{2}$/.test(raw)) {
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(raw);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = match[4] ? Number(match[4]) : 0;
  const minute = match[5] ? Number(match[5]) : 0;
  const second = match[6] ? Number(match[6]) : 0;
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) return null;
  const wanted = Date.UTC(year, month - 1, day, hour, minute, second);
  let utc = wanted;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = chicagoParts(new Date(utc));
    const [shownYear, shownMonth, shownDay] = parts.key.split('-').map(Number);
    const shown = Date.UTC(shownYear, shownMonth - 1, shownDay, parts.hour, parts.minute, second);
    const delta = shown - wanted;
    if (delta === 0) return new Date(utc);
    utc -= delta;
  }
  return new Date(utc);
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asBool(value: unknown): boolean {
  return value === true || value === 1 || value === '1';
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => asString(item)).filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map((item) => asString(item)).filter(Boolean);
  } catch {
    /* comma list */
  }
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

export function parsePublicEvent(value: unknown): BccPublicEvent | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const title = asString(row.title);
  const start = asString(row.start);
  const slug = asString(row.slug);
  const id = asString(row.id);
  const url = asString(row.url);
  if (!title || !start || (!slug && !id) || !isBccEventUrl(url)) return null;
  if (!chicagoWallToDate(start)) return null;
  const end = asString(row.end);
  const cost = row.cost;
  return {
    id: id || slug,
    slug: slug || id,
    url,
    title,
    summary: asString(row.summary),
    description: asString(row.description),
    start,
    end: end || null,
    allDay: asBool(row.allDay),
    recurrence: asString(row.recurrence) || 'none',
    venue: asString(row.venue),
    address: asString(row.address),
    locationUrl: asString(row.locationUrl) || null,
    town: asString(row.town),
    category: asString(row.category),
    categoryKey: asString(row.categoryKey) || 'other',
    tags: asStringList(row.tags),
    cost: typeof cost === 'number' && Number.isFinite(cost) ? String(cost) : asString(cost) || null,
    image: asString(row.image) || null,
    eventUrl: asString(row.eventUrl) || null,
    tier: asString(row.tier) || 'free',
    featured: asBool(row.featured),
    pinned: asBool(row.pinned),
    status: (asString(row.status) || 'active').toLowerCase(),
    updatedAt: asString(row.updatedAt) || null,
  };
}

/** A usable feed, or null when the payload must not replace the last good copy. */
export function parsePublicFeed(payload: unknown): { events: BccPublicEvent[]; omitted: BccOmittedEvent[] } | null {
  if (!payload || typeof payload !== 'object') return null;
  const events = (payload as { events?: unknown }).events;
  if (!Array.isArray(events)) return null;
  const parsed = events.map((item) => parsePublicEvent(item)).filter((item): item is BccPublicEvent => item !== null);
  if (events.length > 0 && parsed.length === 0) return null;
  const omittedRaw = (payload as { omitted?: unknown }).omitted;
  const omitted = Array.isArray(omittedRaw)
    ? omittedRaw.flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const row = item as { id?: unknown; reason?: unknown };
        const id = asString(row.id);
        const reason = asString(row.reason);
        return id && reason ? [{ id, reason }] : [];
      })
    : [];
  return { events: parsed, omitted };
}

function parseStored(value: unknown): StoredBccFeed | null {
  const feed = parsePublicFeed(value);
  if (!feed) return null;
  const fetchedAt = value && typeof value === 'object' ? asString((value as { fetchedAt?: unknown }).fetchedAt) : '';
  return { fetchedAt, events: feed.events, omitted: feed.omitted };
}

function listingId(event: BccPublicEvent, used: Set<string>): string {
  const base = (event.slug || event.id || 'event')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'event';
  let id = base;
  let n = 2;
  while (used.has(id)) id = `${base}-${n++}`;
  used.add(id);
  return id;
}

const droppedStatuses = new Set(['cancelled', 'canceled', 'hidden', 'inactive', 'draft', 'unpublished']);

export function toListedEvent(event: BccPublicEvent, id: string): ListedEvent | null {
  if (droppedStatuses.has(event.status)) return null;
  const start = chicagoWallToDate(event.start);
  if (!start) return null;
  const endRaw = event.end ? chicagoWallToDate(event.end) : null;
  const city = mapTown(event.town);
  const venue = event.venue || (city === 'Countywide' ? 'Bastrop County' : city);
  const summary = event.summary || event.description.slice(0, 240) || event.title;
  const image = event.image && /^https?:\/\//i.test(event.image) ? event.image : undefined;
  const ticketUrl = ticketUrlFor(event);
  const updated = event.updatedAt ? new Date(event.updatedAt) : null;
  const data: ListedEvent['data'] = {
    title: event.title,
    summary,
    start,
    schedule: event.allDay ? 'all-day' : 'timed',
    city,
    venue,
    category: mapCategory(event.categoryKey),
    cost: event.cost?.trim() || 'See the listing',
    tier: mapTier(event),
    featured: event.featured,
    pinned: event.pinned,
    bccTier: event.tier,
    sourceUrl: event.url,
    sourceLabel: SOURCE_LABEL,
    ...(endRaw ? { end: endRaw } : {}),
    ...(event.address ? { address: event.address } : {}),
    ...(image ? { image } : {}),
    ...(ticketUrl ? { ticketUrl } : {}),
    ...(updated && !Number.isNaN(updated.getTime()) ? { updated } : {}),
  };
  if (event.description.trim()) (data as { details?: string }).details = event.description.trim();
  return { id, collection: 'events', data } as ListedEvent;
}

export function toListedEvents(events: BccPublicEvent[]): ListedEvent[] {
  const used = new Set<string>();
  const listed: ListedEvent[] = [];
  for (const event of events) {
    const item = toListedEvent(event, listingId(event, used));
    if (item) listed.push(item);
  }
  return listed;
}

function plainTitle(title: string) {
  return title
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b20\d{2}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** A separate ticket or organizer page. The calendar page itself is not a ticket link. */
export function ticketUrlFor(event: { url?: string | null; eventUrl?: string | null }): string | undefined {
  const raw = (event.eventUrl || '').trim();
  if (!/^https?:\/\//i.test(raw)) return undefined;
  if (sameUrl(raw, event.url)) return undefined;
  return raw;
}

function sameUrl(left?: string | null, right?: string | null) {
  if (!left || !right) return false;
  try {
    const a = new URL(left);
    const b = new URL(right);
    const path = (value: URL) => (value.pathname.length > 1 && value.pathname.endsWith('/') ? value.pathname.slice(0, -1) : value.pathname);
    return a.protocol === b.protocol && a.host === b.host && path(a) === path(b);
  } catch {
    return left.trim() === right.trim();
  }
}

function slugMatches(localId: string, slug: string) {
  if (!slug) return false;
  if (localId === slug) return true;
  const escaped = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped}-\\d{4}-\\d{2}-\\d{2}$`).test(localId);
}

/** Desk listings whose source is a Bastropia story, kept when the BCC feed has no match. */
export function isDeskStoryEvent(event: { data: { sourceUrl?: string | null } }): boolean {
  const source = event.data.sourceUrl?.trim() ?? '';
  if (!source) return false;
  try {
    const url = new URL(source);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();
    return host === 'bastropia.com' && url.pathname.startsWith('/news/');
  } catch {
    return false;
  }
}

export function unmatchedDeskEvents(local: ListedEvent[], bcc: BccPublicEvent[]): ListedEvent[] {
  return local.filter((event) => isDeskStoryEvent(event) && !findBccMatch(event, bcc));
}

function findBccMatch(local: ListedEvent, events: BccPublicEvent[]): BccPublicEvent | undefined {
  const bySource = events.find((event) => sameUrl(local.data.sourceUrl, event.url));
  if (bySource) return bySource;
  const bySlug = events.find((event) => slugMatches(local.id, event.slug) || local.id === event.id);
  if (bySlug) return bySlug;
  const title = plainTitle(local.data.title);
  const day = eventKey(local.data.start);
  const titled = events.filter((event) => {
    const start = chicagoWallToDate(event.start);
    return Boolean(title) && plainTitle(event.title) === title && start && eventKey(start) === day;
  });
  if (!titled.length) return undefined;
  return titled.find((event) => mapTown(event.town) === local.data.city) ?? titled[0];
}

/**
 * Where an old /events/[id] or /ics/[id] address goes.
 * A BCC listing stays on Bastropia. Unmatched upcoming desk listings land on
 * that date. Unmatched past listings land on the calendar. Unknown ids return
 * null so the page can 404.
 */
export function redirectForLegacyEvent(
  id: string,
  local: ListedEvent | undefined,
  events: BccPublicEvent[],
  now = new Date(),
): string | null {
  if (events.some((event) => event.slug === id || event.id === id)) return null;
  if (local) {
    if (findBccMatch(local, events)) return null;
    if (!hasEnded(local, now)) return `/events?date=${eventKey(local.data.start)}`;
    return '/events';
  }
  return null;
}

async function fetchPublicFeed(fetchImpl: typeof fetch): Promise<{ events: BccPublicEvent[]; omitted: BccOmittedEvent[] } | null> {
  const response = await fetchImpl(BCC_EVENTS_FEED, {
    headers: {
      accept: 'application/json',
      'user-agent': 'Bastropia/events (https://bastropia.com)',
    },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    console.error('bcc events fetch failed', response.status);
    return null;
  }
  try {
    return parsePublicFeed(await response.json());
  } catch (error) {
    console.error('bcc events fetch was not json', error);
    return null;
  }
}

async function loadKv(): Promise<SessionKv | undefined> {
  try {
    const { sessionKv } = await import('./sessionKv.ts');
    return sessionKv();
  } catch (error) {
    console.error('bcc events kv unavailable', error);
    return undefined;
  }
}

async function readStored(kv: SessionKv): Promise<StoredBccFeed | null> {
  try {
    return parseStored(await kv.get(BCC_EVENTS_KV_KEY, 'json'));
  } catch (error) {
    console.error('bcc events read failed', error);
    return null;
  }
}

async function readFixture(): Promise<BccPublicEvent[] | null | undefined> {
  const inline = compileTimeValue(() => __BCC_EVENTS_FIXTURE_JSON__);
  if (inline) {
    try {
      const feed = parsePublicFeed(JSON.parse(inline));
      return feed ? feed.events : null;
    } catch (error) {
      console.error('bcc events fixture unreadable', error);
      return null;
    }
  }
  const path = process.env.BCC_EVENTS_FIXTURE;
  if (!path) return undefined;
  try {
    const { readFileSync } = await import('node:fs');
    const feed = parsePublicFeed(JSON.parse(readFileSync(path, 'utf8')));
    return feed ? feed.events : null;
  } catch (error) {
    console.error('bcc events fixture unreadable', error);
    return null;
  }
}

/** Fetch the public feed. A failure does not write, so the last good copy stays. */
export async function refreshBccEvents(options?: {
  kv?: SessionKv;
  fetchImpl?: typeof fetch;
  now?: Date;
}): Promise<{ stored: boolean; count: number }> {
  const kv = options?.kv ?? (await loadKv());
  const previous = kv ? await readStored(kv) : null;
  try {
    const fetched = await fetchPublicFeed(options?.fetchImpl ?? fetch);
    if (!fetched) return { stored: false, count: previous?.events.length ?? 0 };
    const stored: StoredBccFeed = {
      fetchedAt: (options?.now ?? new Date()).toISOString(),
      events: fetched.events,
      omitted: fetched.omitted,
    };
    if (kv) await kv.put(BCC_EVENTS_KV_KEY, JSON.stringify(stored));
    return { stored: Boolean(kv), count: stored.events.length };
  } catch (error) {
    console.error('bcc events refresh failed', error);
    return { stored: false, count: previous?.events.length ?? 0 };
  }
}

async function localEvents(): Promise<ListedEvent[]> {
  const { getCollection } = await import('astro:content');
  return getCollection('events');
}

let buildFeed: Promise<BccPublicEvent[] | null> | undefined;

/** Static prerender has no request binding and an empty KV. Fetch once so those pages match the flag. */
function fetchForBuild(): Promise<BccPublicEvent[] | null> {
  if (sourceStore.getStore()) return Promise.resolve(null);
  if (!buildFeed) {
    buildFeed = fetchPublicFeed(fetch)
      .then((feed) => feed?.events ?? null)
      .catch((error) => {
        console.error('bcc events build fetch failed', error);
        return null;
      });
  }
  return buildFeed;
}

/**
 * A stored feed wins. The request path sets allowNetwork false, so a missing
 * or unreadable KV copy falls back to local Markdown and does not wait on
 * the public feed. The build sandbox is the only caller that may fetch.
 */
export async function resolveBccFeed(options: {
  stored: BccPublicEvent[] | null;
  allowNetwork: boolean;
  fetchFeed: () => Promise<BccPublicEvent[] | null>;
}): Promise<BccPublicEvent[] | null> {
  if (options.stored) return options.stored;
  if (!options.allowNetwork) return null;
  return options.fetchFeed();
}

async function bccEventsFromStore(): Promise<BccPublicEvent[] | null> {
  const fixture = await readFixture();
  if (fixture) return fixture;
  if (fixture === null) return null;
  const kv = await loadKv();
  const stored = kv ? await readStored(kv) : null;
  return resolveBccFeed({
    stored: stored ? stored.events : null,
    allowNetwork: !sourceStore.getStore(),
    fetchFeed: () => fetchForBuild(),
  });
}

const LIST_MEMO_MS = 30_000;
let listMemo: {
  mode: EventsSourceMode;
  at: number;
  pending: Promise<{ events: ListedEvent[]; source: EventSourceKind }>;
} | undefined;

async function loadListedEvents(): Promise<{ events: ListedEvent[]; source: EventSourceKind }> {
  if (eventsSourceMode() === 'bcc') {
    const stored = await bccEventsFromStore();
    if (stored) {
      const listed = toListedEvents(stored);
      const extras = unmatchedDeskEvents(await localEvents(), stored);
      return { events: extras.length ? [...listed, ...extras] : listed, source: 'bcc' };
    }
  }
  return { events: await localEvents(), source: 'local' };
}

export function listEvents(): Promise<{ events: ListedEvent[]; source: EventSourceKind }> {
  const mode = eventsSourceMode();
  const now = Date.now();
  if (listMemo && listMemo.mode === mode && now - listMemo.at < LIST_MEMO_MS) return listMemo.pending;
  const pending = loadListedEvents();
  listMemo = { mode, at: now, pending };
  pending.catch(() => {
    if (listMemo?.pending === pending) listMemo = undefined;
  });
  return pending;
}

/** 301 target for an old desk id that is not a listing we can render. BCC events stay here. */
export async function legacyEventRedirect(id: string, now = new Date()): Promise<string | null> {
  if (eventsSourceMode() !== 'bcc' || !id) return null;
  const locals = await localEvents();
  // A desk listing stays on this site. Thin, past, and repeat dates are noindex
  // on the page itself so a visitor can still open the URL.
  if (locals.some((event) => event.id === id)) return null;
  const stored = await bccEventsFromStore();
  if (!stored) return null;
  return redirectForLegacyEvent(id, undefined, stored, now);
}

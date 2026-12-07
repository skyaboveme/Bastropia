import type { CollectionEntry } from 'astro:content';
import type { Tier } from '../data/taxonomy.ts';
import { addDays, chicagoParts, eventKey, thisWeekendKeys } from './time.ts';

export type ListedEvent = CollectionEntry<'events'>;

export type EventQuery = {
  when?: string | null;
  category?: string | null;
  city?: string | null;
  q?: string | null;
  date?: string | null;
  /** Rec-center fitness and wellness series. Hidden from the main calendar unless this is set. */
  classes?: string | null;
};

const classTitle =
  /yoga|tai chi|fitness|zumba|kickball|stretch|slow flow|fit and strong|core body|mind.?body|restorative|pilates|meditation|strength and condition|workout/;

/** Church services stay on the churches page. Concerts, markets, and holiday events stay in the list. */
export function isWorshipListing(event: ListedEvent) {
  const title = event.data.title.toLowerCase();
  return /\b(worship service|sunday worship|saturday worship|church service|morning worship|holy mass|sunday mass)\b/.test(title);
}

type FeatureListing = {
  title: string;
  start: Date;
  schedule: string;
};

/** Up to three named weekend events, in the approved order. Missing listings are skipped. */
export function selectWeekendFeatures<T extends FeatureListing>(events: T[]): T[] {
  const match = (pattern: RegExp) => events.filter((event) => pattern.test(event.title));
  const weekday = (event: T) => chicagoParts(event.start).weekday;
  const concert = match(/elementary schools['’] downtown winter concert|downtown winter concert/i)[0];
  const annies = match(/\bannie\b/i).sort((left, right) => left.start.getTime() - right.start.getTime());
  const annie = annies.find((event) => weekday(event) === 'Fri') ?? annies.find((event) => weekday(event) === 'Sun') ?? annies[0];
  const katyTimed = match(/katy line\s*&\s*lighted parade|festival of lights/i).find((event) => event.schedule !== 'all-day');
  const katy = katyTimed ?? match(/christmas on the katy line|festival of lights/i).find((event) => event.schedule !== 'all-day') ?? match(/christmas on the katy line|festival of lights/i)[0];
  const parade = match(/holiday by the tracks/i)
    .filter((event) => !/mug purchase/i.test(event.title))
    .find((event) => event.schedule !== 'all-day' && /parade/i.test(event.title));
  const art = match(/art after dark/i)[0];
  return [concert, annie, katy, parade, art].filter((event): event is T => Boolean(event)).slice(0, 3);
}

/** Recurring indoor rec-center classes that bury one-off events if left in the main list. */
export function isClassListing(event: ListedEvent) {
  const venue = event.data.venue.toLowerCase();
  const title = event.data.title.toLowerCase();
  if (!/recreation center|rec center/.test(venue)) return false;
  return classTitle.test(title);
}

/** An event is over once its end has passed. All-day and agenda listings last through that Chicago date. */
export function hasEnded(event: ListedEvent, now = new Date()) {
  const today = eventKey(now);
  if (event.data.schedule === 'all-day' || event.data.schedule === 'agenda') {
    return eventKey(event.data.end ?? event.data.start) < today;
  }
  return (event.data.end ?? event.data.start).getTime() <= now.getTime();
}

function plainTitle(title: string) {
  return title
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(the|a|an|and)\b/g, ' ')
    .replace(/\b20\d{2}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const venueSkip = new Set(['bastrop', 'texas', 'county', 'the', 'and', 'center', 'park', 'library', 'hall', 'church', 'school', 'street']);

function venueWords(venue: string) {
  return venue
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 3 && !venueSkip.has(word));
}

function samePlace(a: string, b: string) {
  const left = venueWords(a);
  const right = new Set(venueWords(b));
  if (left.some((word) => right.has(word))) return true;
  const compact = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  const leftCompact = compact(a);
  const rightCompact = compact(b);
  return Boolean(leftCompact && rightCompact && (leftCompact.includes(rightCompact) || rightCompact.includes(leftCompact)));
}

function sameListing(a: ListedEvent, b: ListedEvent) {
  if (a.data.city !== b.data.city) return false;
  if (eventKey(a.data.start) !== eventKey(b.data.start)) return false;
  const left = chicagoParts(a.data.start);
  const right = chicagoParts(b.data.start);
  if (left.hour !== right.hour || left.minute !== right.minute) return false;
  if (plainTitle(a.data.title) !== plainTitle(b.data.title)) return false;
  return samePlace(a.data.venue, b.data.venue);
}

function listingScore(event: ListedEvent) {
  const summary = event.data.summary;
  const boilerplate = /is on the .+ calendar/i.test(summary) ? 0 : 4;
  return boilerplate + Math.min(summary.length, 500) / 100 + (event.data.image ? 0.5 : 0);
}

/**
 * Drop a second listing of the same gathering when two calendars posted it.
 * Buckets by city, clock time, and title so a few hundred listings stay cheap.
 * Venue matching stays fuzzy inside that bucket.
 */
export function dedupeListings(events: ListedEvent[]) {
  const buckets = new Map<string, ListedEvent[]>();
  const order: ListedEvent[] = [];
  for (const event of events) {
    const parts = chicagoParts(event.data.start);
    const key = `${event.data.city}|${parts.key}|${parts.hour}|${parts.minute}|${plainTitle(event.data.title)}`;
    const bucket = buckets.get(key);
    if (!bucket) {
      buckets.set(key, [event]);
      order.push(event);
      continue;
    }
    const match = bucket.findIndex((item) => sameListing(item, event));
    if (match === -1) {
      bucket.push(event);
      order.push(event);
      continue;
    }
    if (listingScore(event) > listingScore(bucket[match])) {
      const previous = bucket[match];
      bucket[match] = event;
      const index = order.indexOf(previous);
      if (index !== -1) order[index] = event;
    }
  }
  return order;
}

/** Days of listings on one /events page. Later dates are the next page. */
export const EVENT_LIST_DAYS = 45;

/** ItemList and Event nodes on the calendar page. The HTML list can be longer. */
export const EVENT_SCHEMA_LIMIT = 24;

export function listWindow(page: number, anchor: string) {
  const safe = Number.isInteger(page) && page > 0 ? page : 1;
  const start = addDays(anchor, (safe - 1) * EVENT_LIST_DAYS);
  const end = addDays(start, EVENT_LIST_DAYS);
  return { page: safe, start, end };
}

export function eventsInWindow(events: ListedEvent[], start: string, end: string) {
  return events.filter((event) => {
    const key = eventKey(event.data.start);
    return key >= start && key < end;
  });
}

/** Keep the first listings from each organizer so one calendar cannot fill the page. */
export function capOrganizer(events: ListedEvent[], max = 2) {
  const counts = new Map<string, number>();
  return events.filter((event) => {
    const key = (event.data.organizer || event.id).trim().toLowerCase();
    const seen = counts.get(key) ?? 0;
    if (seen >= max) return false;
    counts.set(key, seen + 1);
    return true;
  });
}

export function filterEvents(events: ListedEvent[], query: EventQuery, now = new Date()) {
  const today = chicagoParts(now).key;
  const weekend = new Set(thisWeekendKeys(now));
  const needle = query.q?.trim().toLowerCase() ?? '';
  const classesOnly = query.classes === '1' || query.classes === 'classes';
  const includeClasses = query.classes === 'include';

  const matched = events.filter((event) => {
      const key = eventKey(event.data.start);
      const hour = chicagoParts(event.data.start).hour;
      const classListing = isClassListing(event);
      if (!includeClasses && (classesOnly ? !classListing : classListing)) return false;

      if (query.city && event.data.city !== query.city) return false;
      if (query.category && event.data.category !== query.category) return false;
      if (needle) {
        const haystack = [
          event.data.title,
          event.data.summary,
          event.data.venue,
          event.data.city,
          event.data.organizer ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      if (query.when !== 'all' && hasEnded(event, now)) return false;
      if (query.date) return key === query.date;
      if (query.when === 'today') return key === today;
      if (query.when === 'tonight') {
        return key === today && event.data.schedule === 'timed' && hour >= 17;
      }
      if (query.when === 'weekend') return weekend.has(key);
      if (query.when === 'all') return true;
      return key >= today;
    });

  return sortFeaturedFirst(dedupeListings(matched));
}

/**
 * BCC featured (true or 1), pinned, or a tier of featured, premium, or sponsored.
 * A Bastropia featured or Lost Pines tier counts too, including a paid upgrade.
 */
export function isFeaturedListing(event: ListedEvent, tierOf?: (event: ListedEvent) => Tier) {
  if (event.data.featured || event.data.pinned) return true;
  const raw = (event.data.bccTier ?? '').trim().toLowerCase();
  if (raw === 'featured' || raw === 'premium' || raw === 'sponsored') return true;
  const tier = tierOf?.(event) ?? event.data.tier;
  return tier === 'featured' || tier === 'lost-pines';
}

/** Featured listings first, then the existing start-time order. Stable for equal times. */
export function sortFeaturedFirst(events: ListedEvent[], tierOf?: (event: ListedEvent) => Tier) {
  return events
    .map((event, index) => ({ event, index }))
    .sort((a, b) => {
      const rank = Number(isFeaturedListing(b.event, tierOf)) - Number(isFeaturedListing(a.event, tierOf));
      if (rank !== 0) return rank;
      const time = a.event.data.start.getTime() - b.event.data.start.getTime();
      if (time !== 0) return time;
      return a.index - b.index;
    })
    .map((item) => item.event);
}

export function sortByTier(events: ListedEvent[], tierOf: (event: ListedEvent) => Tier) {
  return sortFeaturedFirst(events, tierOf);
}

/** Featured listings stay ahead of the whole list. Time order follows, including across days. */
export function sortByDayThenTier(events: ListedEvent[], tierOf: (event: ListedEvent) => Tier) {
  return sortFeaturedFirst(events, tierOf);
}

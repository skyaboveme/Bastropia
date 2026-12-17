import { hasEnded, isClassListing, isWorshipListing, type ListedEvent } from './events.ts';
import { eventKey } from './time.ts';

export type EventCrawlReason = 'upcoming' | 'past' | 'repeat' | 'worship' | 'class' | 'thin';

export type EventCrawl = {
  id: string;
  path: string;
  /** Preferred URL. Repeats point at the next instance. Worship points at /churches. */
  canonicalPath: string;
  noindex: boolean;
  indexable: boolean;
  reason: EventCrawlReason;
};

function seriesKey(event: ListedEvent) {
  const title = event.data.title
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b20\d{2}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${event.data.city}|${title}`;
}

/**
 * Past for crawl purposes: the last day of the listing (end, or start when
 * there is no end) is before today in America/Chicago. An end that sits
 * before the start (a date-only BCC end on a timed listing) is ignored.
 * A multi-week run that started earlier but ends later is still current.
 */
export function isPastListing(event: ListedEvent, now = new Date()) {
  const { start, end } = event.data;
  const last = end && end.getTime() >= start.getTime() ? end : start;
  return eventKey(last) < eventKey(now);
}

function thinSummary(summary: string) {
  return summary.trim().length < 40;
}

/**
 * Which event URLs belong in the sitemap.
 * A repeated title keeps the next upcoming instance. The other dates
 * canonicalize to that URL. Worship and rec-center class series stay
 * off the sitemap. Past listings stay reachable and noindex.
 */
export function eventCrawlMap(events: ListedEvent[], now = new Date()): Map<string, EventCrawl> {
  const groups = new Map<string, ListedEvent[]>();
  for (const event of events) {
    const key = seriesKey(event);
    const list = groups.get(key) ?? [];
    list.push(event);
    groups.set(key, list);
  }
  const headOf = new Map<string, string>();
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    const upcoming = list
      .filter((event) => !hasEnded(event, now))
      .sort((a, b) => a.data.start.getTime() - b.data.start.getTime());
    const head = upcoming[0] ?? [...list].sort((a, b) => b.data.start.getTime() - a.data.start.getTime())[0];
    headOf.set(key, head.id);
  }
  const out = new Map<string, EventCrawl>();
  for (const event of events) {
    const key = seriesKey(event);
    const head = headOf.get(key);
    const repeat = Boolean(head && head !== event.id);
    const worship = isWorshipListing(event);
    const klass = isClassListing(event);
    const past = isPastListing(event, now);
    const thin = thinSummary(event.data.summary);
    let reason: EventCrawlReason = 'upcoming';
    if (worship) reason = 'worship';
    else if (klass) reason = 'class';
    else if (past) reason = 'past';
    else if (repeat) reason = 'repeat';
    else if (thin) reason = 'thin';
    const indexable = reason === 'upcoming';
    const canonicalPath = worship ? '/churches' : klass ? '/events' : repeat && head ? `/events/${head}` : `/events/${event.id}`;
    out.set(event.id, {
      id: event.id,
      path: `/events/${event.id}`,
      canonicalPath,
      noindex: !indexable,
      indexable,
      reason,
    });
  }
  return out;
}

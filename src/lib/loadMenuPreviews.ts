import { getCollection } from 'astro:content';
import { churches } from '../data/churches.ts';
import cattle from '../data/cattle.json' with { type: 'json' };
import { eatPlaces } from '../data/eatsSpecials.ts';
import { commissionersDates } from '../data/streams.ts';
import { gasSnapshot } from './gasSnapshot.ts';
import { loadHomes } from './homesLoad.ts';
import { jobMetrics } from './jobs.ts';
import { jobRecords } from './jobsData.ts';
import { listEvents } from './eventSource.ts';
import { menuPreviewLines, type MenuPreviewInput } from './menuPreviews.ts';
import { chicagoParts, eventKey as todayKeyOf } from './time.ts';

const weekdayIndex: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const cache = new Map<string, { at: number; value: Record<string, string> }>();
const cacheMs = 60_000;

function gasForTown(town: string) {
  const county = gasSnapshot.card ? `${gasSnapshot.card.value} at ${gasSnapshot.card.detail}` : undefined;
  if (!town) return { county };
  const group = gasSnapshot.groups.find((item) => item.title === town);
  const station = group?.stations
    .filter((item) => item.regular != null && !item.cash)
    .sort((a, b) => (a.regular ?? 0) - (b.regular ?? 0))[0];
  const townLine = station?.regularText ? `${station.regularText} at ${station.name}` : undefined;
  return { county, town: townLine };
}

export async function loadMenuPreviews(town: string, now: Date): Promise<Record<string, string>> {
  const todayKey = todayKeyOf(now);
  const key = `${town}|${todayKey}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < cacheMs) return hit.value;

  const value = await buildLines(town, now, todayKey).catch(() => ({}));
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function buildLines(town: string, now: Date, todayKey: string) {
  const [stories, guides, events, decisions] = await Promise.all([
    getCollection('news').catch(() => []),
    getCollection('guides').catch(() => []),
    listEvents().catch(() => ({ events: [] })),
    getCollection('decisions').catch(() => []),
  ]);
  const parts = chicagoParts(now);
  const homes = (() => {
    try {
      return loadHomes();
    } catch {
      return null;
    }
  })();
  const jobs = jobMetrics(jobRecords);
  const nextCourt = commissionersDates.find((date) => date >= todayKey) ?? null;
  const latestDecision = [...decisions].sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime())[0];
  const decisionIsFresh = latestDecision && now.getTime() - latestDecision.data.pubDate.getTime() < 14 * 24 * 60 * 60 * 1000;
  const input: MenuPreviewInput = {
    now,
    town,
    todayKey,
    weekday: weekdayIndex[parts.weekday] ?? now.getDay(),
    stories: stories.map((story) => ({
      title: story.data.title,
      place: story.data.place,
      date: story.data.pubDate,
      history: (story.data.thread || '').trim().toLowerCase() === 'this-day',
    })),
    guides: guides.map((guide) => ({
      title: guide.data.title,
      updated: guide.data.updated,
      towns: [...guide.data.towns],
    })),
    events: events.events.map((event) => ({
      title: event.data.title,
      start: event.data.start,
      end: event.data.end,
      city: event.data.city,
      schedule: event.data.schedule,
      featured: Boolean(event.data.featured || event.data.pinned),
    })),
    jobTotal: jobs.total,
    jobsInTown: town ? jobs.byCity[town] ?? 0 : 0,
    weather: null,
    gas: gasForTown(town),
    cattle: cattle.prices.texasFeeder
      ? { price: cattle.prices.texasFeeder.price, week: cattle.prices.texasFeeder.week }
      : null,
    churches: {
      total: churches.length,
      inTown: town ? churches.filter((church) => church.city === town).length : 0,
    },
    homes: {
      total: homes?.newListings ?? 0,
      inTown: town ? homes?.listings.filter((home) => home.town === town).length ?? 0 : 0,
    },
    nextCourt: decisionIsFresh ? null : nextCourt,
    eats: eatPlaces.flatMap((place) =>
      place.offers.map((offer) => ({
        name: place.name,
        city: place.city,
        what: offer.what,
        time: offer.time,
        days: offer.days,
        from: offer.from,
        until: offer.until,
      })),
    ),
  };
  const lines = menuPreviewLines(input);
  if (decisionIsFresh) lines['/government'] = latestDecision.data.title;
  return lines;
}

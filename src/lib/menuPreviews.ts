import { formatPrice, formatWeek } from './cattle.ts';
import { eventKey, labelFromKey, thisWeekendKeys, whenLabel } from './time.ts';

export type MenuStory = {
  title: string;
  place: string;
  date: Date;
  /** This-day history never leads the front page. */
  history?: boolean;
};

export type MenuGuide = { title: string; updated: Date; towns: string[] };

export type MenuEvent = {
  title: string;
  start: Date;
  end?: Date;
  city: string;
  schedule: 'timed' | 'all-day' | 'agenda';
  featured?: boolean;
};

export type MenuOffer = {
  name: string;
  city: string;
  what: string;
  time?: string;
  days: number[];
  from?: string;
  until?: string;
};

export type MenuPreviewInput = {
  now: Date;
  town: string;
  todayKey: string;
  /** Chicago weekday, Sunday = 0. */
  weekday: number;
  stories: MenuStory[];
  guides: MenuGuide[];
  events: MenuEvent[];
  jobTotal: number;
  jobsInTown: number;
  weather: { temp: number; condition: string; high: number | null; low: number | null; alert?: string } | null;
  gas: { county?: string; town?: string } | null;
  cattle: { price: number; week: string } | null;
  churches: { total: number; inTown: number };
  homes: { total: number; inTown: number };
  nextCourt: string | null;
  eats: MenuOffer[];
};

function namesTown(place: string, town: string) {
  if (!town) return false;
  if (place === town) return true;
  if (!place.startsWith(`${town} `)) return false;
  return !/^county\b/i.test(place.slice(town.length + 1));
}

function ended(event: MenuEvent, now: Date, todayKey: string) {
  if (event.schedule === 'all-day' || event.schedule === 'agenda') {
    return eventKey(event.end ?? event.start) < todayKey;
  }
  return (event.end ?? event.start).getTime() <= now.getTime();
}

function pickStory(stories: MenuStory[], town: string) {
  const ranked = [...stories].filter((story) => !story.history).sort((a, b) => b.date.getTime() - a.date.getTime());
  if (town) {
    const local = ranked.find((story) => namesTown(story.place, town));
    if (local) return local;
  }
  return ranked[0];
}

function eventWhen(event: MenuEvent) {
  const day = labelFromKey(eventKey(event.start)).replace(/,.*/, '');
  const clock = whenLabel(event.schedule, event.start, event.end);
  return clock === 'All day' ? day : `${day}, ${clock}`;
}

export function weatherMenuLine(weather: NonNullable<MenuPreviewInput['weather']>) {
  const range = [weather.high != null ? `High ${weather.high}°` : '', weather.low != null ? `${weather.high != null ? 'low' : 'Low'} ${weather.low}°` : '']
    .filter(Boolean)
    .join(', ');
  const sky = `${weather.temp}° and ${weather.condition}.${range ? ` ${range}.` : ''}`;
  return weather.alert ? `${weather.alert}. ${sky}` : sky;
}

function countLine(count: number, noun: string) {
  return `${count.toLocaleString('en-US')} ${noun}`;
}

/** One line per menu card. Missing keys keep the card's static description. */
export function menuPreviewLines(input: MenuPreviewInput): Record<string, string> {
  const lines: Record<string, string> = {};
  const { town, todayKey, now } = input;
  const lead = pickStory(input.stories, town);
  const fresh = input.stories.filter((story) => !story.history && eventKey(story.date) === todayKey);
  if (lead) {
    lines['/news'] = lead.title;
    lines['/'] = !town && fresh.length > 1 ? `${fresh.length} new today. ${lead.title}` : lead.title;
  }

  if (input.weather) lines['/weather'] = weatherMenuLine(input.weather);

  const upcoming = input.events
    .filter((event) => !ended(event, now, todayKey))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const townEvents = town ? upcoming.filter((event) => event.city === town) : upcoming;
  const next = (townEvents.length ? townEvents : upcoming)[0];
  if (next) lines['/events'] = `${next.title}. ${eventWhen(next)}`;

  const weekend = new Set(thisWeekendKeys(now));
  const inWeekend = (event: MenuEvent) => weekend.has(eventKey(event.start));
  const townWeekend = townEvents.filter(inWeekend);
  const weekendEvents = town && townWeekend.length ? townWeekend : upcoming.filter(inWeekend);
  if (weekendEvents.length === 1) lines['/this-weekend'] = `${weekendEvents[0].title}. ${eventWhen(weekendEvents[0])}`;
  else if (weekendEvents.length > 1) {
    const pick = weekendEvents.find((event) => event.featured) ?? weekendEvents[0];
    lines['/this-weekend'] = `${weekendEvents.length} this weekend. ${pick.title}`;
  }

  const guidePool = town ? input.guides.filter((guide) => guide.towns.includes(town)) : input.guides;
  const guide = [...(guidePool.length ? guidePool : input.guides)].sort((a, b) => b.updated.getTime() - a.updated.getTime())[0];
  if (guide) lines['/guides'] = guide.title;

  if (town && input.jobsInTown > 0) lines['/jobs'] = `${countLine(input.jobsInTown, 'openings')} in ${town}`;
  else if (input.jobTotal > 0) lines['/jobs'] = `${countLine(input.jobTotal, 'openings')} in Bastrop County`;

  if (input.gas?.town) lines['/gas'] = input.gas.town;
  else if (input.gas?.county) lines['/gas'] = input.gas.county;

  if (input.cattle && Number.isFinite(input.cattle.price)) {
    lines['/cattle'] = `${formatPrice(input.cattle.price)} per cwt, week of ${formatWeek(input.cattle.week)}`;
  }

  if (town && input.churches.inTown > 0) lines['/churches'] = `${countLine(input.churches.inTown, 'churches')} in ${town}`;
  else if (input.churches.total > 0) lines['/churches'] = `${countLine(input.churches.total, 'churches')} in the county`;

  if (town && input.homes.inTown > 0) lines['/homes'] = `${countLine(input.homes.inTown, 'new')} in ${town}`;
  else if (input.homes.total > 0) lines['/homes'] = `${countLine(input.homes.total, 'new listings')} this week`;

  if (input.nextCourt === todayKey) lines['/government'] = 'Commissioners Court meets today';
  else if (input.nextCourt) lines['/government'] = `Commissioners Court ${labelFromKey(input.nextCourt)}`;

  const offer = input.eats.find((item) => {
    if (town && item.city !== town) return false;
    if (item.from && todayKey < item.from) return false;
    if (item.until && todayKey > item.until) return false;
    return item.days.includes(input.weekday);
  });
  if (offer) lines['/eats'] = `${offer.name}: ${offer.what}${offer.time ? `, ${offer.time}` : ''}`;

  return lines;
}

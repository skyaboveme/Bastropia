/**
 * Shapes the data the Bastropia TV bumper slates show. Pure functions that
 * take what the site's loaders already return. The page wraps each loader in
 * a try/catch, so every shaper accepts null and returns a renderable value.
 */
import { biggestJackpot, drawWhen, shortPrize, type LotteryGame, type LotterySnapshot } from './lottery.ts';
import { moviesFeatureRows } from './movies.ts';
import type { MoviesSnapshot } from './movies.ts';

export type WeatherSlate = {
  town: string;
  temp: number;
  summary: string;
  high: number | null;
  low: number | null;
  rainChance: number | null;
  alert: string | null;
};

export type BurnSlate = { status: string; tone: 'ok' | 'stop' | 'stale'; sub: string };
export type EventRow = { title: string; when: string; where: string };
export type MovieRow = { title: string; sub: string };
export type LotteryRow = { name: string; prize: string; when: string };
export type Headline = { title: string; href: string };

export type TvBumperData = {
  weather: WeatherSlate | null;
  burn: BurnSlate;
  events: EventRow[];
  movies: MovieRow[];
  lottery: LotteryRow[];
  headlines: Headline[];
};

export function weatherSlate(
  forecast: {
    town: string;
    temp: number;
    code: number;
    daily: { high: number; low: number; hasHigh?: boolean; hasLow?: boolean; rain: number }[];
  } | null,
  label: (code: number) => string,
  alerts: { event: string }[] | null,
): WeatherSlate | null {
  if (!forecast || !Number.isFinite(forecast.temp)) return null;
  const today = forecast.daily[0];
  return {
    town: forecast.town,
    temp: Math.round(forecast.temp),
    summary: label(forecast.code),
    high: today && today.hasHigh !== false ? today.high : null,
    low: today && today.hasLow !== false ? today.low : null,
    rainChance: today && Number.isFinite(today.rain) ? Math.round(today.rain) : null,
    alert: alerts?.[0]?.event ?? null,
  };
}

const eventDay = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric' });
const eventTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });

function clean(text: string) {
  return text.replace(/[  ]/g, ' ').replace(/:00(?= [AP]M)/, '').replace(/ AM$/, ' a.m.').replace(/ PM$/, ' p.m.');
}

export function eventRows(
  events: { data: { title: string; start: Date; schedule: string; city: string; venue: string } }[],
  limit = 4,
): EventRow[] {
  return events.slice(0, limit).map((event) => {
    const day = eventDay.format(event.data.start);
    const time = event.data.schedule === 'timed' ? clean(eventTime.format(event.data.start)) : '';
    return {
      title: event.data.title,
      when: time ? `${day}, ${time}` : day,
      where: event.data.venue || event.data.city,
    };
  });
}

export function movieRows(snapshot: MoviesSnapshot | null, now: Date, limit = 3): MovieRow[] {
  try {
    return moviesFeatureRows(snapshot, now, limit);
  } catch {
    return [];
  }
}

const LOTTERY_SHOWN = ['powerball', 'mega-millions', 'lotto-texas'];

export function lotteryRows(snapshot: LotterySnapshot | null, now: Date): LotteryRow[] {
  if (!snapshot) return [];
  const games = LOTTERY_SHOWN.map((id) => snapshot.games.find((game) => game.id === id)).filter(
    (game): game is LotteryGame => Boolean(game && game.prizeAmount),
  );
  const top = biggestJackpot(snapshot, now);
  if (top && !games.includes(top)) games.unshift(top);
  return games.slice(0, 3).map((game) => ({
    name: game.name,
    prize: shortPrize(game.prizeAmount),
    when: game.nextDraw ? drawWhen(game.nextDraw, now) : '',
  }));
}

export function headlineList(
  stories: { id: string; data: { title: string; pubDate: Date } }[],
  now: Date,
  limit = 10,
): Headline[] {
  return stories
    .filter((story) => story.data.pubDate.getTime() <= now.getTime())
    .sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime())
    .slice(0, limit)
    .map((story) => ({ title: story.data.title, href: `/news/${story.id}` }));
}

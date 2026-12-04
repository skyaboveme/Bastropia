import { TZ } from './time.ts';

export type TodayWeather = {
  temp: number;
  sky: string;
  town: string;
  high: number | null;
  low: number | null;
};

export type TodayAlert = {
  event: string;
};

export type TodayStory = {
  title: string;
  href: string;
};

export type TodayEvent = {
  title: string;
  href: string;
  when: string;
};

export type TodayBurn = {
  status: string;
  sub: string;
  tone: 'ok' | 'stop' | 'stale';
};

export type TodaySchools = {
  label: string;
  detail: string;
};

export type TodayFact = {
  href: string;
  label: string;
  detail: string;
  tone: 'ok' | 'stop' | 'stale' | 'quiet';
};

export type TodayBrief = {
  dateLabel: string;
  weather: (TodayFact & { href: '/weather' }) | null;
  alert: TodayFact | null;
  story: TodayStory | null;
  events: TodayEvent[];
  moreEvents: number;
  burn: TodayFact | null;
  schools: TodayFact | null;
  links: { href: string; label: string }[];
};

const MAX_EVENTS = 2;

export function todayDateLabel(now: Date) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(now);
}

function clean(value: string | null | undefined) {
  return (value || '').replace(/\s+/g, ' ').trim();
}

function finite(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function buildTodayBrief(input: {
  now: Date;
  weather: TodayWeather | null;
  alerts: TodayAlert[] | null;
  story: TodayStory | null;
  events: TodayEvent[];
  burn: TodayBurn | null;
  schools: TodaySchools | null;
}): TodayBrief {
  const high = finite(input.weather?.high) ? Math.round(input.weather.high) : null;
  const low = finite(input.weather?.low) ? Math.round(input.weather.low) : null;
  const range = high !== null && low !== null && high !== low ? `H ${high}° · L ${low}°` : '';
  const weather = input.weather && finite(input.weather.temp) && clean(input.weather.sky) && clean(input.weather.town)
    ? {
        href: '/weather' as const,
        label: `${Math.round(input.weather.temp)}° ${clean(input.weather.sky)}`,
        detail: [clean(input.weather.town), range].filter(Boolean).join(' · '),
        tone: 'quiet' as const,
      }
    : null;

  const alertEvent = (input.alerts ?? []).map((alert) => clean(alert.event)).find(Boolean);
  const alert = alertEvent
    ? { href: '/alerts', label: alertEvent, detail: '', tone: 'stop' as const }
    : null;

  const storyTitle = clean(input.story?.title);
  const storyHref = clean(input.story?.href);
  const story = storyTitle && storyHref ? { title: storyTitle, href: storyHref } : null;

  const events = input.events
    .map((event) => ({ title: clean(event.title), href: clean(event.href), when: clean(event.when) }))
    .filter((event) => event.title && event.href);
  const shown = events.slice(0, MAX_EVENTS);

  const burnStatus = clean(input.burn?.status);
  const burn = burnStatus
    ? {
        href: '/burn-ban',
        label: burnStatus,
        detail: clean(input.burn?.sub),
        tone: input.burn?.tone ?? 'ok',
      }
    : null;

  const schoolLabel = clean(input.schools?.label);
  const schools = schoolLabel && schoolLabel !== 'Check districts'
    ? {
        href: '/schools',
        label: schoolLabel === 'Normal day' ? 'Schools open' : `Schools ${schoolLabel.toLowerCase()}`,
        detail: schoolLabel === 'Normal day' ? '' : clean(input.schools?.detail),
        tone: /closed|delayed/i.test(schoolLabel) ? 'stop' as const : 'ok' as const,
      }
    : null;

  return {
    dateLabel: todayDateLabel(input.now),
    weather,
    alert,
    story,
    events: shown,
    moreEvents: Math.max(0, events.length - shown.length),
    burn,
    schools,
    links: [
      { href: '/scores', label: 'Scores' },
      { href: '/this-weekend', label: 'This weekend' },
    ],
  };
}

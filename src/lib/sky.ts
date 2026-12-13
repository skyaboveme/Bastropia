import {
  Body,
  EclipticLongitude,
  Equator,
  Horizon,
  Illumination,
  MoonPhase,
  Observer,
  SearchAltitude,
  SearchMoonQuarter,
  SearchRiseSet,
  NextMoonQuarter,
} from 'astronomy-engine';
import { brightStars, type BrightStar } from '../data/brightStars.ts';
import { showersWithin } from '../data/meteorShowers.ts';

export const SKY_TZ = 'America/Chicago';
export const BASTROP_LAT = 30.1105;
export const BASTROP_LON = -97.3153;

const observer = new Observer(BASTROP_LAT, BASTROP_LON, 150);
const planets = [Body.Mercury, Body.Venus, Body.Mars, Body.Jupiter, Body.Saturn] as const;

export type SkyBody = {
  name: string;
  kind: 'star' | 'planet' | 'moon';
  magnitude: number | null;
  altitude: number;
  azimuth: number;
  direction: string;
  up: boolean;
  color: string;
  note: string;
};

export type SkyTime = { label: string; at: Date | null };

export function bastropObserver() {
  return observer;
}

export function compass(azimuth: number) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(((azimuth % 360) + 360) % 360 / 45) % 8;
  return names[index];
}

export function chicagoClock(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: SKY_TZ,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function chicagoDay(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: SKY_TZ,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function chicagoCalendar(date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: SKY_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value('year'), month: value('month'), day: value('day'), hour: value('hour') };
}

export function atChicago(year: number, month: number, day: number, hour: number, minute = 0) {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: SKY_TZ,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(guess);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const shown = Date.UTC(read('year'), read('month') - 1, read('day'), read('hour'), read('minute'));
  return new Date(guess.getTime() - (shown - guess.getTime()));
}

function round(value: number) {
  return Math.round(value);
}

function place(date: Date, body: Body) {
  const equator = Equator(body, date, observer, true, true);
  return Horizon(date, observer, equator.ra, equator.dec, 'normal');
}

function starPlace(date: Date, star: BrightStar) {
  return Horizon(date, observer, star.raHours, star.dec, 'normal');
}

export function phaseName(degrees: number) {
  const angle = ((degrees % 360) + 360) % 360;
  if (angle < 22.5 || angle >= 337.5) return 'New moon';
  if (angle < 67.5) return 'Waxing crescent';
  if (angle < 112.5) return 'First quarter';
  if (angle < 157.5) return 'Waxing gibbous';
  if (angle < 202.5) return 'Full moon';
  if (angle < 247.5) return 'Waning gibbous';
  if (angle < 292.5) return 'Third quarter';
  return 'Waning crescent';
}

function when(date: Date, limitDays: number, direction: number, body: Body) {
  return SearchRiseSet(body, observer, direction, date, limitDays)?.date ?? null;
}

export function skyReport(now = new Date()) {
  const sun = place(now, Body.Sun);
  const stars: SkyBody[] = brightStars.map((star) => {
    const horizontal = starPlace(now, star);
    return {
      name: star.name,
      kind: 'star' as const,
      magnitude: star.magnitude,
      altitude: round(horizontal.altitude),
      azimuth: round(horizontal.azimuth),
      direction: compass(horizontal.azimuth),
      up: horizontal.altitude > 0,
      color: star.color,
      note: star.constellation,
    };
  }).sort((a, b) => (a.magnitude ?? 9) - (b.magnitude ?? 9));

  const planetRows: SkyBody[] = planets.map((body) => {
    const horizontal = place(now, body);
    const light = Illumination(body, now);
    const rise = when(now, 1, 1, body);
    const set = when(now, 1, -1, body);
    const up = horizontal.altitude > 0;
    const dark = sun.altitude < -6;
    let status = 'Below the horizon';
    if (up && dark) status = 'Visible now';
    else if (up) status = 'Up now, in daylight';
    else if (rise && rise.getTime() - now.getTime() < 14 * 60 * 60 * 1000) status = 'Rises later';
    return {
      name: body,
      kind: 'planet' as const,
      magnitude: Math.round(light.mag * 10) / 10,
      altitude: round(horizontal.altitude),
      azimuth: round(horizontal.azimuth),
      direction: compass(horizontal.azimuth),
      up,
      color: planetColor(body),
      note: `${status}${rise ? ` · rises ${chicagoClock(rise)}` : ''}${set ? ` · sets ${chicagoClock(set)}` : ''}`,
    };
  });

  const moonAngle = MoonPhase(now);
  const moonLight = Illumination(Body.Moon, now);
  const moonHorizontal = place(now, Body.Moon);
  const moonrise = when(now, 1.2, 1, Body.Moon);
  const moonset = when(now, 1.2, -1, Body.Moon);
  const moon = {
    name: phaseName(moonAngle),
    angle: moonAngle,
    waxing: moonAngle < 180,
    illumination: Math.round(moonLight.phase_fraction * 100),
    altitude: round(moonHorizontal.altitude),
    azimuth: round(moonHorizontal.azimuth),
    direction: compass(moonHorizontal.azimuth),
    up: moonHorizontal.altitude > 0,
    rise: moonrise,
    set: moonset,
  };

  const week = Array.from({ length: 7 }, (_, index) => {
    const calendar = chicagoCalendar(new Date(now.getTime() + index * 24 * 60 * 60 * 1000));
    const evening = index === 0 ? now : atChicago(calendar.year, calendar.month, calendar.day, 20);
    const angle = MoonPhase(evening);
    const light = Illumination(Body.Moon, evening);
    return {
      label: index === 0 ? 'Tonight' : chicagoDay(evening),
      name: phaseName(angle),
      angle,
      waxing: angle < 180,
      illumination: Math.round(light.phase_fraction * 100),
    };
  });

  const sunset = when(now, 1, -1, Body.Sun);
  const sunrise = when(now, 1.5, 1, Body.Sun);
  const civilEnd = SearchAltitude(Body.Sun, observer, -1, now, 1, -6)?.date ?? null;
  const nauticalEnd = SearchAltitude(Body.Sun, observer, -1, now, 1, -12)?.date ?? null;
  const astroEnd = SearchAltitude(Body.Sun, observer, -1, now, 1, -18)?.date ?? null;
  const astroStart = astroEnd ? SearchAltitude(Body.Sun, observer, 1, astroEnd, 1, -18)?.date ?? null : null;
  const civilStart = sunrise ? SearchAltitude(Body.Sun, observer, 1, new Date(sunrise.getTime() - 3 * 60 * 60 * 1000), 1, -6)?.date ?? null : null;
  const nauticalStart = sunrise ? SearchAltitude(Body.Sun, observer, 1, new Date(sunrise.getTime() - 3 * 60 * 60 * 1000), 1, -12)?.date ?? null : null;

  let darkStart = astroEnd;
  let darkEnd = astroStart;
  if (astroEnd && moon.up && moonset && moonset > astroEnd && (!astroStart || moonset < astroStart)) darkStart = moonset;
  if (astroStart && moonrise && moonrise > (darkStart ?? astroEnd ?? now) && moonrise < astroStart) darkEnd = moonrise;
  const best = darkStart && darkEnd && darkEnd > darkStart
    ? `Best viewing window tonight: ${chicagoClock(darkStart)} to ${chicagoClock(darkEnd)} CT, after astronomical twilight${moon.up ? ' and after the Moon is down or before it rises' : ''}.`
    : astroEnd
      ? `Astronomical twilight ends at ${chicagoClock(astroEnd)} CT. The Moon is up through the dark hours, so the sky stays moonlit.`
      : 'The dark window for tonight could not be calculated.';

  const events = upcomingEvents(now);

  const visibleStars = stars.filter((star) => star.up);
  const visiblePlanets = planetRows.filter((planet) => planet.note.startsWith('Visible now'));
  const answer = [
    `From Bastrop at ${chicagoClock(now)} CT, ${visibleStars.length} of the catalog stars are above the horizon${visibleStars[0] ? `, with ${visibleStars[0].name} the brightest` : ''}.`,
    `${moon.name}, ${moon.illumination}% lit, is ${moon.up ? `${moon.altitude}° up in the ${moon.direction}` : 'below the horizon'}.`,
    visiblePlanets.length
      ? `${visiblePlanets.map((planet) => planet.name).join(' and ')} ${visiblePlanets.length === 1 ? 'is' : 'are'} visible now.`
      : 'No bright planet is both up and in a dark sky at this minute.',
    best,
  ].join(' ');

  return {
    now,
    sunAltitude: round(sun.altitude),
    stars,
    visibleStars,
    planets: planetRows,
    moon,
    week,
    times: [
      { label: 'Sunset', at: sunset },
      { label: 'Civil twilight ends', at: civilEnd },
      { label: 'Nautical twilight ends', at: nauticalEnd },
      { label: 'Astronomical twilight ends', at: astroEnd },
      { label: 'Astronomical twilight starts', at: astroStart },
      { label: 'Nautical twilight starts', at: nauticalStart },
      { label: 'Civil twilight starts', at: civilStart },
      { label: 'Sunrise', at: sunrise },
    ] satisfies SkyTime[],
    best,
    answer,
    events,
  };
}

function planetColor(body: Body) {
  if (body === Body.Saturn) return '#e6d3a1';
  if (body === Body.Jupiter) return '#f0d7b0';
  if (body === Body.Mars) return '#e07a4c';
  if (body === Body.Venus) return '#fff4d2';
  return '#d7dbe0';
}

function lonDelta(a: number, b: number) {
  let delta = a - b;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;
  return delta;
}

export function upcomingEvents(now: Date, days = 30) {
  const events: { at: Date; title: string; detail: string }[] = [];
  let quarter = SearchMoonQuarter(now);
  const end = now.getTime() + days * 24 * 60 * 60 * 1000;
  for (let index = 0; index < 6 && quarter.time.date.getTime() <= end; index += 1) {
    const title = ['New moon', 'First quarter', 'Full moon', 'Third quarter'][quarter.quarter] ?? 'Moon quarter';
    if (quarter.time.date.getTime() >= now.getTime()) {
      events.push({ at: quarter.time.date, title, detail: `${chicagoDay(quarter.time.date)}, ${chicagoClock(quarter.time.date)} CT` });
    }
    quarter = NextMoonQuarter(quarter);
  }

  const pairs: [Body, Body][] = [
    [Body.Mercury, Body.Venus],
    [Body.Venus, Body.Mars],
    [Body.Venus, Body.Jupiter],
    [Body.Mars, Body.Jupiter],
    [Body.Jupiter, Body.Saturn],
    [Body.Mars, Body.Saturn],
  ];
  for (const [left, right] of pairs) {
    let previous = lonDelta(EclipticLongitude(left, now), EclipticLongitude(right, now));
    for (let hour = 3; hour <= days * 24; hour += 3) {
      const at = new Date(now.getTime() + hour * 60 * 60 * 1000);
      const delta = lonDelta(EclipticLongitude(left, at), EclipticLongitude(right, at));
      if (previous === 0 || previous * delta < 0 || (Math.abs(delta) < 1 && Math.abs(previous) >= 1)) {
        if (Math.abs(delta) < 4) {
          events.push({
            at,
            title: `${left} and ${right} conjunction`,
            detail: `About ${Math.max(0.2, Math.abs(Math.round(delta * 10) / 10))}° apart in ecliptic longitude. ${chicagoDay(at)}.`,
          });
        }
        break;
      }
      previous = delta;
    }
  }

  for (const item of showersWithin(now, days)) {
    events.push({
      at: item.peak,
      title: `${item.shower.name} meteor shower`,
      detail: `Peak night. Radiant in ${item.shower.radiant}. Typical ZHR ${item.shower.zhr}. ${item.shower.note}`,
    });
  }

  return events.sort((a, b) => a.at.getTime() - b.at.getTime());
}

export function sunAltitude(date: Date) {
  return place(date, Body.Sun).altitude;
}

export function domePoint(azimuth: number, altitude: number) {
  const radius = ((90 - Math.min(90, Math.max(0, altitude))) / 90) * 78;
  const radians = (azimuth * Math.PI) / 180;
  return {
    x: Math.round((100 + radius * Math.sin(radians)) * 10) / 10,
    y: Math.round((100 - radius * Math.cos(radians)) * 10) / 10,
  };
}

export function hourLabel(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: SKY_TZ,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function tonightSpan(now: Date) {
  const sun = place(now, Body.Sun);
  if (sun.altitude < 0) {
    const sunset = SearchRiseSet(Body.Sun, observer, -1, now, -1)?.date ?? now;
    const sunrise = SearchRiseSet(Body.Sun, observer, 1, now, 1)?.date ?? new Date(now.getTime() + 8 * 60 * 60 * 1000);
    return { sunset, sunrise };
  }
  const sunset = SearchRiseSet(Body.Sun, observer, -1, now, 1)?.date ?? now;
  const sunrise = SearchRiseSet(Body.Sun, observer, 1, sunset, 1)?.date ?? new Date(sunset.getTime() + 13 * 60 * 60 * 1000);
  return { sunset, sunrise };
}

function hourMarks(start: Date, end: Date) {
  const marks: Date[] = [];
  const first = chicagoCalendar(start);
  let cursor = atChicago(first.year, first.month, first.day, first.hour, 0);
  if (cursor.getTime() < start.getTime() - 30 * 60 * 1000) cursor = new Date(cursor.getTime() + 60 * 60 * 1000);
  while (cursor.getTime() <= end.getTime() + 20 * 60 * 1000 && marks.length < 15) {
    marks.push(cursor);
    const next = chicagoCalendar(new Date(cursor.getTime() + 60 * 60 * 1000));
    cursor = atChicago(next.year, next.month, next.day, next.hour, 0);
  }
  if (!marks.length) marks.push(start);
  return marks;
}

export function nightFrames(now = new Date()) {
  const { sunset, sunrise } = tonightSpan(now);
  const marks = hourMarks(sunset, sunrise);
  const catalog = [
    ...brightStars.map((star) => ({ id: star.name, name: star.name, kind: 'star' as const, color: star.color })),
    ...planets.map((body) => ({ id: body, name: body, kind: 'planet' as const, color: planetColor(body) })),
    { id: 'Moon', name: 'Moon', kind: 'moon' as const, color: '#f4efe0' },
  ];
  const frames = marks.map((at) => ({
    label: hourLabel(at),
    at: at.getTime(),
    bodies: catalog.map((item) => {
      const horizontal = item.kind === 'star'
        ? starPlace(at, brightStars.find((star) => star.name === item.id)!)
        : place(at, item.kind === 'moon' ? Body.Moon : item.id as Body);
      const spot = domePoint(horizontal.azimuth, horizontal.altitude);
      return { id: item.id, x: spot.x, y: spot.y, up: horizontal.altitude > 0 };
    }),
  }));
  let nowIndex = 0;
  let best = Infinity;
  frames.forEach((frame, index) => {
    const gap = Math.abs(frame.at - now.getTime());
    if (gap < best) {
      best = gap;
      nowIndex = index;
    }
  });
  return { frames, catalog, nowIndex, nowLabel: `Now · ${hourLabel(now)} CT` };
}

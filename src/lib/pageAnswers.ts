import type { SchoolDay } from './interruptions.ts';
import type { Forecast, WeatherAlert } from './weather.ts';
import { highLowPhrase, weatherLabel } from './weather.ts';
import { eventKey, formatLong, formatTime, labelFromKey } from './time.ts';

const chicagoStamp = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  weekday: 'long',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

const weekendDay = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

export function checkedStamp(date: Date) {
  return `${chicagoStamp.format(date)} CT`;
}

export function weekendSpan(keys: string[]) {
  const label = (key: string) => {
    const [year, month, day] = key.split('-').map(Number);
    return weekendDay.format(new Date(Date.UTC(year, month - 1, day, 12)));
  };
  const year = keys[0]?.slice(0, 4) ?? '';
  if (!keys.length) return year;
  if (keys.length === 1) return `${label(keys[0])}, ${year}`;
  return `${label(keys[0])}–${label(keys[keys.length - 1])}, ${year}`;
}

/** An extra performance stays inside its own pick, so the list's final "and" is still the last event. */
export function withMatinee(mainWhen: string, matineeWhen: string) {
  return `${mainWhen}, with a matinee ${matineeWhen}`;
}

/** Comma before "and", and that "and" only before the last pick. */
export function joinWeekendPicks(lines: string[]) {
  if (lines.length <= 1) return lines[0] ?? '';
  return `${lines.slice(0, -1).join(', ')}, and ${lines[lines.length - 1]}`;
}

export function weekendPickLines(picks: { title: string; city: string; when: string }[]) {
  return joinWeekendPicks(picks.map((pick) => `${pick.title}, ${pick.city}, ${pick.when}`));
}

export function weekendAnswer(input: {
  keys: string[];
  picks: { title: string; city: string; when: string }[];
  count: number;
  weather: string | null;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const span = weekendSpan(input.keys);
  const joined = weekendPickLines(input.picks);
  const picks = joined ? `the biggest events are ${joined}` : 'the featured listings are not on this calendar';
  const weather = input.weather ? ` Weather: ${input.weather}` : '';
  const list =
    input.count === 0
      ? 'Nothing else is listed below.'
      : `The full list of ${input.count} event${input.count === 1 ? '' : 's'} is below.`;
  return `This weekend in Bastrop County (${span}): ${picks}.${weather} ${list} Confirm times with the organizer or Bastrop County Calendar. Updated ${checkedStamp(now)}.`;
}

export function weatherSentence(forecast: Forecast | null) {
  if (!forecast) return null;
  const today = forecast.daily[0];
  const range = highLowPhrase(today, 'short');
  if (!range) return `${forecast.temp}° and ${weatherLabel(forecast.code).toLowerCase()} in ${forecast.town}.`;
  return `${forecast.temp}° and ${weatherLabel(forecast.code).toLowerCase()} in ${forecast.town}, ${range}.`;
}

function alertSentence(alerts: WeatherAlert[] | null) {
  if (alerts === null) return 'The National Weather Service alert check did not load.';
  const hit = alerts.find((alert) => /freeze|frost|winter|ice|storm|tornado|severe|thunder|wind|flood/i.test(alert.event));
  if (!hit) return 'No National Weather Service freeze or storm alert is active for Bastrop County.';
  const until = hit.ends ? ` until ${formatTime(new Date(hit.ends))} CT` : '';
  return `A ${hit.event} is in effect${until}.`;
}

export function nextFreeze(forecast: Forecast | null) {
  const night = forecast?.daily.find((day) => day.hasLow !== false && day.low <= 32);
  if (!night) return null;
  return { date: night.date, label: labelFromKey(night.date), low: night.low };
}

const freezeWatchDay = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

/** Freeze-watch label for the selected town. Null when no night in the 7-day forecast is at or below 32°. */
export function freezeWatchLabel(forecast: Forecast | null) {
  const freeze = nextFreeze(forecast);
  if (!freeze) return null;
  const [year, month, day] = freeze.date.split('-').map(Number);
  const when = freezeWatchDay.format(new Date(Date.UTC(year, month - 1, day, 12)));
  return `Freeze watch: ${when} (${freeze.low}°)`;
}

export function weatherCopy(forecast: Forecast | null, alerts: WeatherAlert[] | null, now = new Date()) {
  const stamp = checkedStamp(now);
  const title = 'Bastrop, TX weather today and 7-day forecast, freeze and storm alerts';
  if (!forecast) {
    return {
      title,
      description: `The Bastrop County forecast did not load. Live radar and National Weather Service alerts. Updated ${stamp}.`,
      answer: `The Bastrop forecast did not load, so this page does not state a temperature, a high, or a low. ${alertSentence(alerts)} Source: National Weather Service; updated ${stamp}.`,
      faqs: weatherFaqs(null, alerts, now),
    };
  }
  const todayKey = eventKey(now);
  const today = forecast.daily.find((day) => day.date === todayKey) ?? forecast.daily[0];
  const sky = weatherLabel(forecast.code).toLowerCase();
  const range = highLowPhrase(today);
  const highLow = range ? `, with ${range} today` : '';
  const freeze = nextFreeze(forecast);
  const freezeLine = freeze
    ? `The next night with a forecast low at or below 32° is ${freeze.label} (${freeze.low}°).`
    : 'The next night with a forecast low at or below 32° is none in the 7-day forecast.';
  const answer = `Bastrop weather, ${formatLong(now)}: ${forecast.temp}° and ${sky} at ${formatTime(now)} CT${highLow}. ${alertSentence(alerts)} ${freezeLine} Source: National Weather Service; updated ${stamp}.`;
  return {
    title,
    description: `Bastrop County forecast for ${formatLong(now)}: ${forecast.temp}° and ${sky}, ${alertSentence(alerts)} Live radar and National Weather Service alerts, updated ${stamp}.`,
    answer,
    faqs: weatherFaqs(forecast, alerts, now),
  };
}

function weatherFaqs(forecast: Forecast | null, alerts: WeatherAlert[] | null, now: Date): { q: string; a: string }[] {
  const today = forecast?.daily.find((day) => day.date === eventKey(now)) ?? forecast?.daily[0];
  const todayAnswer = forecast
    ? `${forecast.temp}° and ${weatherLabel(forecast.code).toLowerCase()} at ${formatTime(now)} CT${highLowPhrase(today, 'short') ? `, ${highLowPhrase(today, 'short')}` : ''}. ${alertSentence(alerts)}`
    : 'The forecast did not load, so this page does not state a temperature.';
  const freeze = nextFreeze(forecast);
  const freezeAnswer = !forecast
    ? 'The forecast did not load, so this page does not name a freeze night.'
    : freeze
      ? `${freeze.label}, with a forecast low of ${freeze.low}°.`
      : 'None in the 7-day forecast.';
  return [
    { q: 'What is the weather in Bastrop today?', a: todayAnswer },
    { q: 'When is the next night at or below 32°?', a: freezeAnswer },
    {
      q: 'Is the weather different in Smithville or Cedar Creek?',
      a: 'Yes. Conditions at the county seat are not the conditions in Smithville or Cedar Creek. Use the town menu on this page, or the town weather links at the bottom, to pick yours.',
    },
    {
      q: 'Where can I see radar for Bastrop County?',
      a: 'The radar map on this page shows National Weather Service radar over the Bastrop County line.',
    },
  ];
}

export function schoolCopy(days: SchoolDay[], now = new Date()) {
  const stamp = checkedStamp(now);
  const date = formatLong(now);
  const remembered = days.filter((day) => day.fromMemory);
  const live = days.filter((day) => !day.fromMemory);
  const changed = live.filter((day) => day.status === 'closed' || day.status === 'delayed');
  const failed = live.filter((day) => day.status === 'unknown');
  const quiet = live.filter((day) => day.status === 'normal');
  let status: string;
  if (!remembered.length && failed.length === days.length) {
    status = 'Bastropia could not read the district homepages, and there is no earlier reading to repeat.';
  } else if (!remembered.length && !failed.length && !changed.length) {
    status = 'no Bastrop County school district has posted a closing or delay.';
  } else if (!remembered.length && !failed.length && changed.length) {
    status = `these districts have posted changes: ${changed.map((day) => `${day.name}: ${day.label.toLowerCase()}`).join('; ')}.`;
  } else {
    const parts: string[] = [];
    if (changed.length) {
      parts.push(`these districts have posted changes: ${changed.map((day) => `${day.name}: ${day.label.toLowerCase()}`).join('; ')}.`);
    }
    if (quiet.length) parts.push(`${quiet.map((day) => `${day.name}: ${day.label.toLowerCase()}`).join('; ')}.`);
    if (remembered.length) {
      parts.push(
        `${remembered.map((day) => `${day.name}: live check failed`).join('; ')}. Last reading is on each line, with its time.`,
      );
    }
    if (failed.length) parts.push(`${failed.map((day) => day.name).join(', ')} did not load, and there is no earlier reading.`);
    status = parts.join(' ');
  }
  const answer = `As of ${formatTime(now)} CT on ${date}, ${status} Bastropia checks each district's homepage. The district's own notice is the authority. Call the campus if a child is already on the way.`;
  const faqs = [
    ...days.map((day) => ({
      q: `Is ${day.name} closed today?`,
      a:
        day.status === 'unknown'
          ? `${day.name}: the homepage did not load, and there is no earlier reading. That is not a normal day. Check the district page.`
          : day.fromMemory
            ? `${day.name}: the live check failed. ${day.note}`
            : `${day.name}: ${day.label}. ${day.note}`,
    })),
    {
      q: 'How does Bastropia know a school is closed?',
      a: 'It reads each district homepage. A normal day means that homepage has no closing or delay dated today. A holiday later in the week stays on the district calendar.',
    },
    {
      q: 'Can I get an alert when a district closes or delays?',
      a: 'Yes. Each district line has an email option, and the alerts page offers a text when school status changes.',
    },
    { q: 'What if my child is already on the way?', a: 'Call the campus.' },
  ];
  return {
    title: 'Are Bastrop County schools closed today? Bastrop, Elgin, Smithville, McDade ISD',
    description: `Closing and delay status for Bastrop ISD, Elgin ISD, Smithville ISD and McDade ISD for ${date}, checked ${stamp} from each district homepage.`,
    answer,
    faqs,
  };
}

type RoadLine = { route: string; label: string; detail: string };
type RoadStop = { route: string; kind: string; from: string; to: string; detail: string };

export function roadCopy(
  input: { roads: RoadLine[]; closures: RoadStop[]; loaded: boolean },
  now = new Date(),
) {
  const stamp = checkedStamp(now);
  const title = 'Bastrop County road closures and highway alerts today: SH 71, US 290';
  const phone = 'A closure can change before this page does, so call (800) 452-9292 for conditions.';
  if (!input.loaded) {
    const answer = `DriveTexas did not load, so this page does not list a closure count for Bastrop County. ${phone} Updated ${stamp}.`;
    return {
      title,
      description: `Road closures, crashes and construction on SH 71 and US 290 in Bastrop County. DriveTexas did not load at ${stamp}. Phone for conditions: (800) 452-9292.`,
      answer,
      faqs: roadFaqs(answer),
    };
  }
  const stops = input.closures;
  const listed =
    stops.length === 0
      ? 'DriveTexas lists no road closures or crashes'
      : `DriveTexas lists ${stops.length} closure${stops.length === 1 ? '' : 's'} or crash${stops.length === 1 ? '' : 'es'}: ${stops
          .slice(0, 4)
          .map((stop) => `${stop.route}${stop.from ? `, ${stop.from}` : ''}${stop.detail ? `, ${stop.detail}` : ''}`)
          .join('; ')}`;
  const work = (route: string) => {
    const hit = input.roads.find((road) => road.route === route);
    if (!hit || hit.label === '—' || hit.label === 'None listed') return `${route} construction: none listed`;
    return `${route} construction: ${hit.detail || hit.label}`;
  };
  const answer = `As of ${stamp}, ${listed} in Bastrop County. ${work('SH 71')}. ${work('US 290')}. ${phone}`;
  return {
    title,
    description: `Road closures, crashes and construction on SH 71 and US 290 in Bastrop County as of ${stamp}, from DriveTexas. Phone for conditions: (800) 452-9292.`,
    answer,
    faqs: roadFaqs(answer),
  };
}

function roadFaqs(status: string): { q: string; a: string }[] {
  return [
    { q: 'Are any roads closed in Bastrop County today?', a: status },
    { q: 'What number do I call for road conditions?', a: '(800) 452-9292.' },
    {
      q: 'Where can I see traffic speeds and crash counts?',
      a: 'The traffic page shows speeds and the crash count for SH 71, SH 21, SH 95 and US 290.',
    },
    {
      q: 'Can I get an alert when a road closes?',
      a: 'Yes. This page has “Email me if a road closes,” and the alerts page can text you when a road you pick changes.',
    },
  ];
}

export function burnFaqs(status: string, checked: string): { q: string; a: string }[] {
  return [
    {
      q: 'Is there a burn ban in Bastrop County today?',
      a: `${status} as of ${checked}, from the county outdoor-burning page and the Texas A&M Forest Service map.`,
    },
    {
      q: 'If there is no burn ban, can I burn?',
      a: 'Not automatically. A clear page still leaves the TCEQ outdoor-burning rule in place, which prohibits burning and allows narrow exceptions with conditions.',
    },
    { q: 'What should I not burn?', a: 'Do not burn trash, tires, treated wood, shingles or chemicals.' },
    {
      q: 'Who do I call about outdoor burning?',
      a: 'The county Office of Emergency Management, (512) 581-4022. Inside ESD No. 2, call (844) 347-3373. If a fire escapes, call 911.',
    },
    {
      q: "Is Bastropia's burn-ban page the official order?",
      a: 'No. The county page is the order. Bastropia repeats the county status so neighbors can see it next to the calendar.',
    },
  ];
}

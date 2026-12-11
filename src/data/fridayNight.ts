export const fridayNightDate = '2026-12-11';
export const fridayNightZone = 'America/Chicago';

export const fridayNightTitle = "Friday night, Dec. 11: what's on and when";
export const fridayNightCaption =
  'Times and prices are as posted by organizers early Friday. Plans change; check the official page before you go.';
export const fridayNightPastNote = 'This guide was for Fri., Dec. 11, 2026';
export const fridayNightCostUnknown = 'See official page';
export const fridayNightOfficial = 'Official page';

export const fridayNightTowns = ['All', 'Bastrop', 'Lost Pines', 'Smithville', 'McDade', 'Elgin'] as const;

export const fridayNightTimes = [
  { id: 'all', label: 'All' },
  { id: 'early', label: 'Early evening' },
  { id: 'late', label: '7 p.m. and later' },
] as const;

export type FridayNightWhen = (typeof fridayNightTimes)[number]['id'];

export type FridayNightEvent = {
  id: string;
  title: string;
  town: string;
  venue: string;
  address?: string;
  start: string;
  startLabel?: string;
  end: string | null;
  endLabel?: string;
  cost: string | null;
  note: string;
  url: string;
  urlLabel: string;
};

export const fridayNightEvents: FridayNightEvent[] = [
  {
    id: 'elgin-girls-soccer',
    title: 'Elgin girls soccer vs. Giddings (scrimmage)',
    town: 'Elgin',
    venue: 'Elgin High School',
    start: '2026-12-11T17:30:00-06:00',
    end: null,
    cost: null,
    note: 'Home scrimmage; games at 5:30 and 7:15 p.m.',
    url: 'https://www.elginisd.net/fs/calendar-manager/events.ics?calendar_ids[]=2',
    urlLabel: 'Elgin ISD calendar',
  },
  {
    id: 'river-of-lights',
    title: 'River of Lights',
    town: 'Bastrop',
    venue: "June Hill Pape Riverwalk, Fisherman's Park",
    address: "Fisherman's Park, Willow St., Bastrop",
    start: '2026-12-11T17:30:00-06:00',
    startLabel: 'Dusk (sunset about 5:30 p.m.)',
    end: '2026-12-11T22:00:00-06:00',
    endLabel: 'about 10 p.m.',
    cost: 'Free',
    note: 'Half-mile of lights along the Colorado River, nightly through Jan. 4.',
    url: 'https://www.discoverbastroptx.org/events/lost-pines-christmas/bastrop-river-of-lights/',
    urlLabel: 'Visit Bastrop',
  },
  {
    id: 'holiday-music-park',
    title: 'Holiday Music in the Park',
    town: 'Bastrop',
    venue: "Fisherman's Park, by the Christmas tree",
    address: "Fisherman's Park, Willow St., Bastrop",
    start: '2026-12-11T18:00:00-06:00',
    end: '2026-12-11T19:00:00-06:00',
    cost: 'No admission listed',
    note: 'Bastrop High School Choir and Founders Classical Academy Christmas Choir; hot cocoa.',
    url: 'https://www.cityofbastrop.org/page/parks.home',
    urlLabel: 'City of Bastrop Parks & Recreation',
  },
  {
    id: 'rendezvous-gala',
    title: 'Rendezvous Gala',
    town: 'Bastrop',
    venue: 'Bastrop Convention & Exhibit Center',
    address: '1408 Chestnut St., Bastrop',
    start: '2026-12-11T18:00:00-06:00',
    end: '2026-12-11T22:00:00-06:00',
    cost: '$100',
    note: 'Bastrop County Historical Society fundraiser: buffet, auctions, DJ.',
    url: 'https://www.bastropcountyhistoricalsociety.com/rendezvousgala',
    urlLabel: 'Bastrop County Historical Society',
  },
  {
    id: 'hyatt-santa',
    title: 'Meet Santa and Mrs. Claus',
    town: 'Lost Pines',
    venue: 'Hyatt Regency Lost Pines Resort & Spa',
    address: '575 Hyatt Lost Pines Rd.',
    start: '2026-12-11T18:00:00-06:00',
    end: '2026-12-11T20:00:00-06:00',
    cost: null,
    note: 'Fridays and Saturdays through Dec. 19.',
    url: 'https://www.discoverbastroptx.org/event/meet-santa-and-mrs-claus/9041/',
    urlLabel: 'Visit Bastrop',
  },
  {
    id: 'scream-hollow',
    title: 'Twisted Christmas at Scream Hollow',
    town: 'Smithville',
    venue: 'Scream Hollow',
    address: '149 Split Rail Lane, Smithville',
    start: '2026-12-11T18:00:00-06:00',
    end: '2026-12-11T23:00:00-06:00',
    cost: 'From $29.95',
    note: 'Krampus parade at 7 p.m.; timed tickets.',
    url: 'https://app.hauntpay.com/events/2026-Twisted-Christmas-tickets',
    urlLabel: 'Scream Hollow tickets',
  },
  {
    id: 'celtic-yuletide',
    title: 'Sherwood Celtic Yuletide Festival',
    town: 'McDade',
    venue: 'Sherwood Forest Faire',
    address: '1883 Old Highway 20, McDade',
    start: '2026-12-11T18:00:00-06:00',
    end: '2026-12-11T23:00:00-06:00',
    cost: null,
    note: 'Friday bands: Dallahan, Haggis X-1, House of Hamill. Runs through Sunday.',
    url: 'https://www.sherwoodforestfaire.com/celtic-music-festival',
    urlLabel: 'Sherwood Forest Faire',
  },
  {
    id: 'wonderful-life',
    title: "It's a Wonderful Life movie night",
    town: 'Smithville',
    venue: 'Smithville Brewing Company',
    address: '661 NW Loop 230, Smithville',
    start: '2026-12-11T18:00:00-06:00',
    end: null,
    cost: null,
    note: "Kids' activities and cocoa from 6; movie at 7.",
    url: 'https://www.smithvillebrewing.com/events',
    urlLabel: 'Smithville Brewing',
  },
  {
    id: 'lifewomen-bingo',
    title: 'LifeWomen Bingo All the Way',
    town: 'Bastrop',
    venue: 'LifeFamily Bastrop Fellowship Hall',
    address: '1096 SH 71 W, Bastrop',
    start: '2026-12-11T18:30:00-06:00',
    end: '2026-12-11T20:00:00-06:00',
    cost: 'Free',
    note: 'For women; register online; bring a wrapped ornament and a finger food.',
    url: 'https://lifefamily-37151.churchcenter.com/registrations/events/3926951',
    urlLabel: 'LifeFamily registration',
  },
  {
    id: 'jamie-krueger',
    title: 'Jamie Krueger Group',
    town: 'Bastrop',
    venue: 'Copper Shot Distillery',
    address: '809 Main St., Bastrop',
    start: '2026-12-11T19:00:00-06:00',
    end: '2026-12-11T22:00:00-06:00',
    cost: null,
    note: 'Blues-rock trio; 18+ after 7 p.m. Fridays.',
    url: 'https://www.coppershotdistillery.com/bastrop-downtown-copper-shot-distillery-events',
    urlLabel: 'Copper Shot events',
  },
  {
    id: 'todd-deatherage',
    title: 'Todd Deatherage',
    town: 'Bastrop',
    venue: "Neighbor's Kitchen & Yard",
    address: '601 Chestnut St. #C, Bastrop',
    start: '2026-12-11T19:00:00-06:00',
    end: '2026-12-11T22:00:00-06:00',
    cost: null,
    note: 'Live music by the river.',
    url: 'https://neighborstx.com/events',
    urlLabel: "Neighbor's events",
  },
  {
    id: 'twsc',
    title: 'T.W.S.C. (Trainwreck Shipping Company)',
    town: 'Bastrop',
    venue: "Gracie's at The Grace Miller",
    address: '706 Pine St., Bastrop',
    start: '2026-12-11T19:30:00-06:00',
    end: '2026-12-11T22:30:00-06:00',
    cost: null,
    note: 'Live music with dinner.',
    url: 'https://gracemillerbastrop.com/bastrop-grace-miller-gracie-s-lunch-and-dinner-events',
    urlLabel: "Gracie's events",
  },
  {
    id: 'annie',
    title: 'Annie',
    town: 'Bastrop',
    venue: 'Bastrop Opera House',
    address: '711 Spring St., Bastrop',
    start: '2026-12-11T19:30:00-06:00',
    end: null,
    cost: null,
    note: 'Musical runs through Dec. 20.',
    url: 'https://www.bastropoperahouse.org/upcoming-shows/annie',
    urlLabel: 'Bastrop Opera House',
  },
  {
    id: 'mad-guy',
    title: 'The Gift of the Mad-Guy',
    town: 'Smithville',
    venue: "What's Next Theatre",
    address: '109 NW 2nd St., Smithville',
    start: '2026-12-11T19:30:00-06:00',
    end: null,
    cost: '$10; $5 students and veterans; under 13 free',
    note: "Playhouse Smithville's Christmas songs and skits; last show Saturday.",
    url: 'https://ctxlivetheatre.com/productions/20261204-the-gift-of-the-mad-guy-by-playhouse-smit/',
    urlLabel: 'CTX Live Theatre listing',
  },
  {
    id: 'legion-karaoke',
    title: 'Friday Night Karaoke (The RAB Show)',
    town: 'Bastrop',
    venue: 'American Legion Post 533',
    address: '3003 Loop 150 E, Bastrop',
    start: '2026-12-11T20:00:00-06:00',
    end: null,
    cost: null,
    note: 'Weekly; the post says it is open to the public.',
    url: 'https://www.americanlegionpost533.com/upcoming-events',
    urlLabel: 'American Legion Post 533',
  },
];

export const fridayNightRoad = {
  note: 'Away games tonight (no home varsity basketball in the county found). Times from MaxPreps unless noted; confirm with the school.',
  games: [
    {
      team: 'Bastrop girls basketball',
      opponent: 'at Anderson (Austin)',
      start: '2026-12-11T19:00:00-06:00',
      url: 'https://www.maxpreps.com/tx/bastrop/bastrop-bears/basketball/girls/schedule/',
    },
    {
      team: 'Cedar Creek boys basketball',
      opponent: 'at Hyde Park (Austin)',
      start: '2026-12-11T20:00:00-06:00',
      url: 'https://www.maxpreps.com/tx/cedar-creek/cedar-creek-eagles/basketball/schedule/',
    },
    {
      team: 'Cedar Creek girls basketball',
      opponent: 'at LASA (Austin)',
      start: '2026-12-11T20:00:00-06:00',
      url: 'https://www.maxpreps.com/tx/cedar-creek/cedar-creek-eagles/basketball/girls/schedule/',
    },
    {
      team: 'Elgin boys basketball',
      opponent: 'at Cameron Yoe (JV 5 p.m., varsity 6:15 p.m.; Elgin ISD calendar)',
      start: '2026-12-11T18:15:00-06:00',
      url: 'https://www.maxpreps.com/tx/elgin/elgin-wildcats/basketball/schedule/',
    },
    {
      team: 'Elgin girls basketball',
      opponent: 'at Iola',
      start: '2026-12-11T18:00:00-06:00',
      url: 'https://www.maxpreps.com/tx/elgin/elgin-wildcats/basketball/girls/schedule/',
    },
    {
      team: 'Smithville boys basketball',
      opponent: 'at Navarro',
      start: '2026-12-11T18:30:00-06:00',
      url: 'https://www.maxpreps.com/tx/smithville/smithville-tigers/basketball/schedule/',
    },
  ],
};

const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: fridayNightZone,
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const dayParts = new Intl.DateTimeFormat('en-US', {
  timeZone: fridayNightZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});

function part(date: Date, type: Intl.DateTimeFormatPartTypes) {
  return dayParts.formatToParts(date).find((item) => item.type === type)?.value ?? '';
}

export function chicagoDate(date: Date) {
  return `${part(date, 'year')}-${part(date, 'month')}-${part(date, 'day')}`;
}

export function formatClock(iso: string) {
  const text = clock.format(new Date(iso)).replace(/\s/g, ' ');
  const [time, day] = text.split(' ');
  const [hour, minute] = time.split(':');
  const suffix = day.toLowerCase() === 'pm' ? 'p.m.' : 'a.m.';
  if (minute === '00') return `${hour} ${suffix}`;
  return `${hour}:${minute} ${suffix}`;
}

export function eventWhen(event: FridayNightEvent) {
  const start = event.startLabel ?? formatClock(event.start);
  if (event.endLabel) return `${start}–${event.endLabel}`;
  if (event.end) return `${start}–${formatClock(event.end)}`;
  return start;
}

export function startsBeforeSeven(iso: string) {
  return Number(part(new Date(iso), 'hour')) < 19;
}

export function eventWindow(event: FridayNightEvent): Exclude<FridayNightWhen, 'all'> {
  return startsBeforeSeven(event.start) ? 'early' : 'late';
}

export function sortedFridayNightEvents(events = fridayNightEvents) {
  return [...events].sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
}

export function visibleFridayNightEvents(town: string, when: FridayNightWhen, events = fridayNightEvents) {
  return sortedFridayNightEvents(events).filter((event) => {
    const townOk = town === 'All' || event.town === town;
    const whenOk = when === 'all' || eventWindow(event) === when;
    return townOk && whenOk;
  });
}

export function isGuideNight(now: Date) {
  return chicagoDate(now) === fridayNightDate;
}

export function isAfterGuide(now: Date) {
  return chicagoDate(now) > fridayNightDate;
}

export function isHappening(event: Pick<FridayNightEvent, 'start' | 'end'>, now: Date) {
  if (!isGuideNight(now)) return false;
  const current = now.getTime();
  if (current < Date.parse(event.start)) return false;
  if (event.end) return current < Date.parse(event.end);
  return true;
}

export function eventCost(event: FridayNightEvent) {
  return event.cost ?? fridayNightCostUnknown;
}

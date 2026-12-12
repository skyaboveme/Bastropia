export type SmallTownStatus = 'live' | 'next' | 'coming';

export type SmallTownStop = {
  part: number;
  name: string;
  slug: string;
  status: SmallTownStatus;
  url: string | null;
  zip: string | null;
  pop2020: number | null;
  driveMiles: number | null;
  driveMinutes: number | null;
  hook: string;
};

export type SmallTownFilter = 'all' | 'live' | 'coming';

export const smallTownsSeries = {
  title: 'Small Towns of Bastrop County',
  description:
    "Stop explorer for Bastropia's series on the unincorporated communities and smaller towns beyond Bastrop, Elgin and Smithville.",
  sources: {
    population:
      'U.S. Census Bureau, 2020 census counts for census-designated places (TIGERweb, checked Dec. 12, 2026). Rockne, Upton, String Prairie and Jeddo are not CDPs, so population is null.',
    drive:
      "Bastropia route check with OSRM (OpenStreetMap) from the Bastrop County Courthouse, 804 Pecan St., to each community's census internal point or Handbook of Texas coordinates, Dec. 12, 2026. Rounded; real times vary.",
    zip: 'Only ZIPs Bastropia has confirmed are filled; null = leave blank.',
  },
  towns: [
    {
      part: 1,
      name: 'Rosanky',
      slug: 'rosanky',
      status: 'live',
      url: '/news/small-towns-bastrop-county-rosanky-texas-guide',
      zip: '78953',
      pop2020: 1473,
      driveMiles: 17,
      driveMinutes: 25,
      hook: 'Snake Prairie became Rosanky in 1893; a crossroads of FM 535 and Texas 304.',
    },
    {
      part: 2,
      name: 'Red Rock',
      slug: 'red-rock',
      status: 'live',
      url: '/news/small-towns-bastrop-county-red-rock-texas-guide',
      zip: '78662',
      pop2020: 410,
      driveMiles: 16,
      driveMinutes: 22,
      hook: "Named, the story goes, for a red rock in a settler's chimney.",
    },
    {
      part: 3,
      name: 'Rockne',
      slug: 'rockne',
      status: 'live',
      url: '/news/small-towns-bastrop-county-rockne-texas-guide',
      zip: '78602',
      pop2020: null,
      driveMiles: 13,
      driveMinutes: 18,
      hook: "A German Catholic farm town that later took Knute Rockne's name.",
    },
    {
      part: 4,
      name: 'Paige',
      slug: 'paige',
      status: 'live',
      url: '/news/small-towns-bastrop-county-paige-texas-guide',
      zip: '78659',
      pop2020: 278,
      driveMiles: 15,
      driveMinutes: 19,
      hook: 'Railroad water stop turned German cotton town on U.S. 290.',
    },
    {
      part: 5,
      name: 'McDade',
      slug: 'mcdade',
      status: 'live',
      url: '/news/small-towns-bastrop-county-mcdade-texas-guide',
      zip: '78650',
      pop2020: 720,
      driveMiles: 16,
      driveMinutes: 27,
      hook: 'Old Tie City rail stop: 1883 Christmas feud, a saloon museum and the Watermelon Festival.',
    },
    {
      part: 6,
      name: 'Cedar Creek',
      slug: 'cedar-creek',
      status: 'live',
      url: '/news/small-towns-bastrop-county-cedar-creek-texas-guide',
      zip: '78612',
      pop2020: 3154,
      driveMiles: 13,
      driveMinutes: 17,
      hook: "1832 creekside settlement turned the county's fast-growing western gateway.",
    },
    {
      part: 7,
      name: 'Wyldwood and Circle D-KC Estates',
      slug: 'wyldwood',
      status: 'live',
      url: '/news/small-towns-bastrop-county-wyldwood-circle-d-texas-guide',
      zip: null,
      pop2020: 6282,
      driveMiles: 11,
      driveMinutes: 16,
      hook: 'Two big neighborhoods that the census counts like towns. (Pop. = 3,694 + 2,588.)',
    },
    {
      part: 8,
      name: 'Camp Swift',
      slug: 'camp-swift',
      status: 'live',
      url: '/news/small-towns-bastrop-county-camp-swift-texas-guide',
      zip: null,
      pop2020: 7943,
      driveMiles: 7,
      driveMinutes: 14,
      hook: 'A World War II Army camp that became a community of nearly 8,000.',
    },
    {
      part: 9,
      name: 'String Prairie, Upton and Jeddo',
      slug: 'stringprairie',
      status: 'live',
      url: '/news/small-towns-bastrop-county-string-prairie-upton-jeddo-texas-guide',
      zip: null,
      pop2020: null,
      driveMiles: null,
      driveMinutes: null,
      hook: "The tiny crossroads that still dot the county's back roads.",
    },
    {
      part: 10,
      name: 'All-in-one guide',
      slug: 'small-towns-of-bastrop-county-guide',
      status: 'live',
      url: '/news/small-towns-of-bastrop-county-guide',
      zip: null,
      pop2020: null,
      driveMiles: null,
      driveMinutes: null,
      hook: 'Every town in one complete Small Towns of Bastrop County guide.',
    },
  ] satisfies SmallTownStop[],
};

const numberFormat = new Intl.NumberFormat('en-US');

export function smallTownPartLabel(part: number) {
  return part >= 10 ? 'Guide' : `Part ${part}`;
}

export function smallTownStatusLabel(status: SmallTownStatus) {
  if (status === 'live') return 'Live';
  if (status === 'next') return 'Next up';
  return 'Coming soon';
}

export function smallTownFacts(town: SmallTownStop) {
  const bits: string[] = [];
  if (town.pop2020 != null) bits.push(`${numberFormat.format(town.pop2020)} in 2020`);
  if (town.zip) bits.push(`ZIP ${town.zip}`);
  if (town.driveMiles != null && town.driveMinutes != null) {
    bits.push(`${town.driveMiles} miles, ${town.driveMinutes} min from the courthouse`);
  }
  return bits.join(' · ');
}

export function smallTownMatches(town: SmallTownStop, filter: SmallTownFilter) {
  if (filter === 'all') return true;
  if (filter === 'live') return town.status === 'live';
  return town.status === 'coming' || town.status === 'next';
}

export function smallTownFilterCount(filter: SmallTownFilter) {
  return smallTownsSeries.towns.filter((town) => smallTownMatches(town, filter)).length;
}

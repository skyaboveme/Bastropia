export type HomesTown = {
  key: string;
  label: string;
  count: number;
  residentialCount: number;
  medianListPriceResidential: number | null;
  medianPricePerSqft: number | null;
  smallSample: boolean;
};

export type HomesListing = {
  address: string;
  town: string;
  price: number | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  daysOnZillow: number;
  listingUrl: string;
  homeType: string;
  latitude: number | null;
  longitude: number | null;
};

export type HomesSnapshot = {
  asOf: string;
  asOfLabel: string;
  newListings: number;
  medianListPriceResidential: number | null;
  medianPricePerSqft: number | null;
  towns: HomesTown[];
  listings: HomesListing[];
};

type RawTown = {
  count?: number;
  residentialCount?: number;
  medianListPriceResidential?: number | null;
  medianPricePerSqft?: number | null;
};

type RawListing = {
  address?: string;
  town?: string;
  price?: number | null;
  beds?: number | null;
  baths?: number | null;
  sqft?: number | null;
  daysOnZillow?: number;
  listingUrl?: string;
  homeType?: string;
  latitude?: number | null;
  longitude?: number | null;
  inBastropCounty?: boolean;
};

type RawSnapshot = {
  asOf?: string;
  summary?: {
    countywide?: RawTown;
    byTown?: Record<string, RawTown>;
  };
  newListings?: RawListing[];
};

const townOrder = [
  { key: 'Bastrop', label: 'Bastrop' },
  { key: 'Elgin', label: 'Elgin in Bastrop County' },
  { key: 'Smithville', label: 'Smithville' },
  { key: 'Cedar Creek', label: 'Cedar Creek' },
  { key: 'Paige', label: 'Paige' },
] as const;

export function homesFileDate(path: string) {
  const name = path.split('/').pop() || '';
  const match = name.match(/^(\d{4})-(\d{2})-(\d{2})\.json$/);
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function newestHomesPath(paths: string[]) {
  return paths
    .map((path) => ({ path, date: homesFileDate(path) }))
    .filter((item) => item.date)
    .sort((a, b) => b.date.localeCompare(a.date))[0]?.path || '';
}

export function snapshotLabel(iso: string) {
  const date = homesFileDate(`${iso}.json`);
  if (!date) return iso;
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day)),
  );
}

export function listedAgo(days: number) {
  if (days <= 0) return 'Listed today';
  if (days === 1) return 'Listed about 1 day ago';
  return `Listed about ${days} days ago`;
}

export function publicHomes(raw: RawSnapshot): HomesSnapshot {
  const asOf = homesFileDate(`${raw.asOf || ''}.json`) || raw.asOf || '';
  const county = raw.summary?.countywide;
  const byTown = raw.summary?.byTown || {};
  const towns = townOrder.map((town) => {
    const row = byTown[town.key] || {};
    const residentialCount = row.residentialCount || 0;
    return {
      key: town.key,
      label: town.label,
      count: row.count || 0,
      residentialCount,
      medianListPriceResidential: row.medianListPriceResidential ?? null,
      medianPricePerSqft: row.medianPricePerSqft ?? null,
      smallSample: residentialCount < 5,
    };
  });
  const listings = (raw.newListings || [])
    .filter((item) => item.inBastropCounty !== false && item.address && item.listingUrl)
    .map((item) => ({
      address: item.address || '',
      town: item.town || '',
      price: item.price ?? null,
      beds: item.beds ?? null,
      baths: item.baths ?? null,
      sqft: item.sqft ?? null,
      daysOnZillow: item.daysOnZillow ?? 0,
      listingUrl: item.listingUrl || '',
      homeType: item.homeType || '',
      latitude: typeof item.latitude === 'number' ? item.latitude : null,
      longitude: typeof item.longitude === 'number' ? item.longitude : null,
    }));
  return {
    asOf,
    asOfLabel: snapshotLabel(asOf),
    newListings: county?.count ?? listings.length,
    medianListPriceResidential: county?.medianListPriceResidential ?? null,
    medianPricePerSqft: county?.medianPricePerSqft ?? null,
    towns,
    listings,
  };
}

/** Bastrop County plate used by the homes map. Listing pins from the weekly snapshot fall inside it. */
export const homesMapFrame = {
  minLat: 29.88,
  maxLat: 30.46,
  minLng: -97.6,
  maxLng: -97.0,
  width: 640,
  height: 400,
};

export function homesMapPoint(lat: number, lng: number, frame = homesMapFrame) {
  const x = ((lng - frame.minLng) / (frame.maxLng - frame.minLng)) * frame.width;
  const y = ((frame.maxLat - lat) / (frame.maxLat - frame.minLat)) * frame.height;
  return { x, y };
}

export const countyHomeSearches = [
  { name: 'Zillow', href: 'https://www.zillow.com/bastrop-county-tx/', mark: 'Z' },
  { name: 'Realtor.com', href: 'https://www.realtor.com/realestateandhomes-search/Bastrop-County_TX', mark: 'R' },
  { name: 'Redfin', href: 'https://www.redfin.com/county/2654/TX/Bastrop-County', mark: 'Rf' },
  { name: 'Homes.com', href: 'https://www.homes.com/bastrop-county-tx/', mark: 'H' },
  { name: 'HAR.com', href: 'https://www.har.com/bastrop-county/homes-for-sale', mark: 'HAR' },
] as const;


import { directoryTowns, type City } from '../data/taxonomy.ts';

/** Hometown cookie. One year. An empty value means the whole county. Member accounts write the same cookie. */
export const townCookie = 'bp_town';
/** Earlier picker. Still read so a saved town is not forgotten. */
export const legacyTownCookie = 'bastropia-city';
export const townCookieMaxAge = 60 * 60 * 24 * 365;

const known = new Set<string>(directoryTowns);

export function readTown(value: string | undefined | null): City | '' {
  let town = (value ?? '').replace(/\+/g, ' ').trim();
  try {
    town = decodeURIComponent(town);
  } catch {
    /* keep the raw value */
  }
  if (known.has(town)) return town as City;
  return '';
}

export function chosenTown(primary: string | undefined | null, legacy: string | undefined | null): City | '' {
  return readTown(primary) || readTown(legacy);
}

/** Town matches stay in their original order, then everything else. */
export function townFirst<T>(items: T[], town: string, placeOf: (item: T) => string): T[] {
  if (!town) return items;
  const mine: T[] = [];
  const rest: T[] = [];
  for (const item of items) {
    if (placeOf(item) === town) mine.push(item);
    else rest.push(item);
  }
  return [...mine, ...rest];
}

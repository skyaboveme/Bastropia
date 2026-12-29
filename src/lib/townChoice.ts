import { directoryTowns, type City } from '../data/taxonomy.ts';

/** Homepage chips. Wyldwood also covers nearby unincorporated places. */
export const myBastropiaTowns = [
  'Bastrop',
  'Elgin',
  'Smithville',
  'Cedar Creek',
  'Paige',
  'McDade',
  'Red Rock',
  'Rosanky',
  'Wyldwood',
] as const;

export type MyBastropiaTown = (typeof myBastropiaTowns)[number];

export const myBastropiaTownKey = 'bastropia-my-town';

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

export function townChipLabel(town: string) {
  return town === 'Wyldwood' ? 'Wyldwood / other' : town;
}

export function itemMatchesTown(
  town: string,
  fields: { place?: string; city?: string; title?: string; tags?: readonly string[] },
) {
  if (!town) return false;
  const needle = town.toLowerCase();
  const place = (fields.place || fields.city || '').trim().toLowerCase();
  if (place === needle) return true;
  const tags = (fields.tags ?? []).map((tag) => tag.toLowerCase());
  if (tags.some((tag) => tag === needle || tag.includes(needle))) return true;
  const hay = `${fields.place || ''} ${fields.city || ''} ${fields.title || ''} ${tags.join(' ')}`.toLowerCase();
  return hay.includes(needle);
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

export function townFirstMatch<T>(
  items: T[],
  town: string,
  fieldsOf: (item: T) => { place?: string; city?: string; title?: string; tags?: readonly string[] },
): T[] {
  if (!town) return items;
  const mine: T[] = [];
  const rest: T[] = [];
  for (const item of items) {
    if (itemMatchesTown(town, fieldsOf(item))) mine.push(item);
    else rest.push(item);
  }
  return [...mine, ...rest];
}

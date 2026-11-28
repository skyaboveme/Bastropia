import { townPages } from '../data/towns.ts';

const namedFeedTowns = new Set(['bastrop', 'elgin', 'smithville']);

/** Other towns get a feed once several stories are filed under that place. */
export const EXTRA_TOWN_FEED_MIN = 3;

export function feedTowns(places: string[]) {
  const counts = new Map<string, number>();
  for (const place of places) counts.set(place, (counts.get(place) ?? 0) + 1);
  return townPages.filter((town) => namedFeedTowns.has(town.slug) || (counts.get(town.name) ?? 0) >= EXTRA_TOWN_FEED_MIN);
}

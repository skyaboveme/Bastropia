import maps from '../data/eatsMaps.json' with { type: 'json' };
import { directoryNameKey } from '../data/directory.ts';

export type EatsMapHours = { day: string; hours: string };

export type EatsMap = {
  slug: string;
  name: string;
  town: string;
  rating: number | null;
  reviewCount: number | null;
  hours: EatsMapHours[] | null;
  mapsUrl: string;
  photo: string | null;
};

const rows = maps as EatsMap[];

function nameKeys(name: string) {
  const full = directoryNameKey(name);
  const bare = directoryNameKey(name.replace(/\s*\([^)]*\)\s*/g, ' '));
  return [...new Set([full, bare].filter(Boolean))];
}

function hrefSlug(href: string | undefined) {
  if (!href) return '';
  const path = href.split('?')[0].replace(/\/+$/, '');
  const slug = path.split('/').pop() || '';
  return slug.toLowerCase();
}

export function eatsMapBySlug(slug: string | undefined): EatsMap | null {
  if (!slug) return null;
  const key = slug.toLowerCase();
  return rows.find((row) => row.slug.toLowerCase() === key) ?? null;
}

/** Maps record for a directory card. Name and town first, then the listing slug. */
export function eatsMapFor(name: string, town: string | null, href?: string): EatsMap | null {
  const want = new Set(nameKeys(name));
  let hits = rows.filter((row) => nameKeys(row.name).some((key) => want.has(key)));
  if (town) {
    const townKey = directoryNameKey(town);
    const inTown = hits.filter((row) => directoryNameKey(row.town) === townKey);
    if (inTown.length) hits = inTown;
  }
  if (!hits.length && href) {
    const slug = hrefSlug(href);
    hits = rows.filter((row) => row.slug.toLowerCase() === slug);
  }
  if (hits.length <= 1) return hits[0] ?? null;
  const exact = hits.filter((row) => directoryNameKey(row.name) === directoryNameKey(name));
  return (exact.length === 1 ? exact[0] : hits[0]) ?? null;
}

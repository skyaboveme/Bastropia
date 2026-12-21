import additionsFile from '../data/directoryAdditions.json' with { type: 'json' };
import mapsFile from '../data/directoryMaps.json' with { type: 'json' };
import { comingItems, type ComingItem } from '../data/comingToBastrop.ts';
import { directoryNameKey } from '../data/directory.ts';
import { isClosedDirectorySlug } from './directoryFollow.ts';
import { addDays, eventKey } from './time.ts';

export type OpenedPlace = {
  name: string;
  town: string;
  openedDate: string;
  directoryHref: string;
  storyHref?: string;
};

export const JUST_OPENED_WINDOW_DAYS = 30;
export const JUST_OPENED_CARD_LIMIT = 5;

type Entry = {
  name?: string;
  town?: string;
  openedDate?: string | null;
  confidence?: string;
  editorNotes?: string;
};

type Coming = { name?: string; sources?: string[] };

type Raw = {
  entries?: Entry[];
  comingSoon?: Coming[];
};

const excluded = new Set(['howdy', "yoli's tacos y mas"]);

const directories = [
  ...(mapsFile as { name: string; slug: string }[]),
  ...(additionsFile as { name: string; slug: string }[]),
];

const aliases: Record<string, string> = {
  [directoryNameKey('Wound Care America (Advanced Wound Care Center)')]: 'wound-care-america-llc',
};

export function directoryHrefFor(name: string) {
  const key = directoryNameKey(name);
  const alias = aliases[key];
  const hit = alias
    ? { slug: alias }
    : directories.find((row) => directoryNameKey(row.name) === key);
  if (!hit || isClosedDirectorySlug(hit.slug)) return '';
  return `/directory/${hit.slug}`;
}

function confirmedEntries(raw: Raw) {
  return (raw.entries || []).filter((entry) => {
    const name = (entry.name || '').trim();
    if (!name || excluded.has(name.toLowerCase())) return false;
    if (entry.confidence !== 'news-confirmed' || !entry.openedDate) return false;
    return !/relocation of an existing/i.test(entry.editorNotes || '');
  });
}

function toOpenedPlace(entry: Entry): OpenedPlace {
  return {
    name: entry.name || '',
    town: entry.town || '',
    openedDate: entry.openedDate || '',
    directoryHref: directoryHrefFor(entry.name || ''),
  };
}

export function newestOpened(raw: Raw, limit = 4): OpenedPlace[] {
  return confirmedEntries(raw)
    .sort((a, b) => String(b.openedDate).localeCompare(String(a.openedDate)))
    .slice(0, limit)
    .map(toOpenedPlace);
}

const MONTHS: Record<string, string> = {
  january: '01',
  jan: '01',
  february: '02',
  feb: '02',
  march: '03',
  mar: '03',
  april: '04',
  apr: '04',
  may: '05',
  june: '06',
  jun: '06',
  july: '07',
  jul: '07',
  august: '08',
  aug: '08',
  september: '09',
  sept: '09',
  sep: '09',
  october: '10',
  oct: '10',
  november: '11',
  nov: '11',
  december: '12',
  dec: '12',
};

/** Pull a calendar day out of tracker copy such as "Opened Oct. 12, 2026". */
export function parseOpenedDate(value: string) {
  const iso = value.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];
  const named = value.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i,
  );
  if (!named) return '';
  const month = MONTHS[named[1].toLowerCase()];
  if (!month) return '';
  return `${named[3]}-${month}-${named[2].padStart(2, '0')}`;
}

export function openedNameKey(name: string) {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function openedDateLabel(iso: string) {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const months = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
  return `${months[Number(match[2]) - 1]} ${Number(match[3])}`;
}

function inWindow(openedDate: string, today: string, days: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(openedDate)) return false;
  return openedDate >= addDays(today, -days) && openedDate <= today;
}

function sortNewest(places: OpenedPlace[]) {
  return [...places].sort((a, b) => b.openedDate.localeCompare(a.openedDate) || a.name.localeCompare(b.name));
}

/** Confirmed openings from every weekly Just opened file, newest first, limited to the last `days` days. */
export function recentOpenedFromFiles(raws: Raw[], now = new Date(), days = JUST_OPENED_WINDOW_DAYS): OpenedPlace[] {
  const today = eventKey(now);
  const byName = new Map<string, OpenedPlace>();
  for (const raw of raws) {
    for (const entry of confirmedEntries(raw)) {
      const place = toOpenedPlace(entry);
      const key = openedNameKey(place.name);
      if (!key || !inWindow(place.openedDate, today, days)) continue;
      const current = byName.get(key);
      if (!current || place.openedDate > current.openedDate) byName.set(key, place);
    }
  }
  return sortNewest([...byName.values()]);
}

/** Coming to Bastrop rows marked open, when the tracker copy includes a calendar day. */
export function recentOpenedFromComing(items: ComingItem[] = comingItems, now = new Date(), days = JUST_OPENED_WINDOW_DAYS): OpenedPlace[] {
  const today = eventKey(now);
  return sortNewest(
    items.flatMap((item) => {
      if (item.status !== 'open now' && item.status !== 'reopened') return [];
      const openedDate = parseOpenedDate(item.when);
      if (!inWindow(openedDate, today, days)) return [];
      return [
        {
          name: item.name,
          town: item.town,
          openedDate,
          directoryHref: directoryHrefFor(item.name),
          storyHref: item.story,
        },
      ];
    }),
  );
}

/** Homepage Just opened card: tracker + Coming to Bastrop, last 30 days, newest at the top. */
export function recentJustOpened(
  raws: Raw[],
  now = new Date(),
  options: { days?: number; coming?: ComingItem[]; limit?: number } = {},
): OpenedPlace[] {
  const days = options.days ?? JUST_OPENED_WINDOW_DAYS;
  const merged = new Map<string, OpenedPlace>();
  for (const place of [...recentOpenedFromFiles(raws, now, days), ...recentOpenedFromComing(options.coming ?? comingItems, now, days)]) {
    const key = openedNameKey(place.name);
    const current = merged.get(key);
    if (!current || place.openedDate > current.openedDate) merged.set(key, place);
    else if (place.openedDate === current.openedDate) {
      merged.set(key, {
        ...current,
        directoryHref: current.directoryHref || place.directoryHref,
        storyHref: current.storyHref || place.storyHref,
      });
    }
  }
  const ranked = sortNewest([...merged.values()]);
  return options.limit ? ranked.slice(0, options.limit) : ranked;
}

export function comingWithSources(raw: Raw) {
  return (raw.comingSoon || []).filter((item) => (item.sources || []).length > 0 && item.name);
}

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

export function newestJustOpenedPath(paths: string[]) {
  return paths
    .map((path) => ({ path, date: homesFileDate(path) }))
    .filter((item) => item.date)
    .sort((a, b) => b.date.localeCompare(a.date))[0]?.path || '';
}

/** Newest dated file that actually lists openings. An empty week keeps the previous card. */
export function justOpenedPathWithEntries(items: { path: string; entries?: unknown }[]) {
  const withEntries = items.filter((item) => Array.isArray(item.entries) && item.entries.length > 0);
  return newestJustOpenedPath(withEntries.map((item) => item.path));
}

/** Homepage card link. The newest story tagged just-opened, so a new week replaces the previous roundup. */
export function newestJustOpenedStoryHref(
  stories: { id: string; pubDate: Date; tags?: string[] }[],
  fallback = '/news/just-opened-in-bastrop-county',
) {
  const ranked = stories
    .filter((story) => (story.tags ?? []).includes('just-opened'))
    .sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime() || a.id.localeCompare(b.id));
  return ranked[0] ? `/news/${ranked[0].id}` : fallback;
}

import additionsFile from '../data/directoryAdditions.json' with { type: 'json' };
import mapsFile from '../data/directoryMaps.json' with { type: 'json' };
import { directoryNameKey } from '../data/directory.ts';
import { isClosedDirectorySlug } from './directoryFollow.ts';

export type OpenedPlace = {
  name: string;
  town: string;
  openedDate: string;
  directoryHref: string;
};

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

export function newestOpened(raw: Raw, limit = 4): OpenedPlace[] {
  const entries = (raw.entries || []).filter((entry) => {
    const name = (entry.name || '').trim();
    if (!name || excluded.has(name.toLowerCase())) return false;
    if (entry.confidence !== 'news-confirmed' || !entry.openedDate) return false;
    return !/relocation of an existing/i.test(entry.editorNotes || '');
  });
  return entries
    .sort((a, b) => String(b.openedDate).localeCompare(String(a.openedDate)))
    .slice(0, limit)
    .map((entry) => ({
      name: entry.name || '',
      town: entry.town || '',
      openedDate: entry.openedDate || '',
      directoryHref: directoryHrefFor(entry.name || ''),
    }));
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

import { directoryGroupList, directoryLabelInfo } from './directoryGroups.ts';
import type { DirectoryIndexRow } from './directoryView.ts';

export type CrawlItem = {
  name: string;
  href: string;
  external: boolean;
  town: string;
  trade: string;
  phone: string;
  tel: string;
};

export type CrawlGroup = { id: string; label: string; items: CrawlItem[] };

export type DirectoryCrawl = {
  total: number;
  withPhone: number;
  towns: { name: string; count: number }[];
  groups: CrawlGroup[];
};

const OTHER = 'other';

/** A maps import with no real name. It should not render as a business. */
export function isPlaceholderListing(entry: { id?: string; name?: string; n?: string }) {
  const name = String(entry.name ?? entry.n ?? '').trim();
  const id = String(entry.id || '').trim();
  return name === '.' || id === 'maps:listing';
}

/**
 * Plain-HTML view of the same rows the JS filter uses. Everything here is
 * counted from the rows, so the intro, the index, and the JSON-LD cannot
 * disagree with the 'N businesses' line.
 */
export function buildDirectoryCrawl(rows: DirectoryIndexRow[], townOrder: readonly string[]): DirectoryCrawl {
  const known = directoryGroupList();
  const buckets = new Map<string, CrawlGroup>(known.map((group) => [group.id, { id: group.id, label: group.label, items: [] }]));
  const townCounts = new Map<string, number>();
  let withPhone = 0;
  let total = 0;

  for (const row of rows) {
    if (isPlaceholderListing(row)) continue;
    const name = String(row.n || '').replace(/\s+/g, ' ').trim();
    if (!name) continue;
    const href = String(row.h || '').trim() || '/directory';
    const info = directoryLabelInfo(String(row.c || ''));
    const id = buckets.has(info.group) ? info.group : OTHER;
    if (!buckets.has(id)) buckets.set(id, { id, label: 'Other businesses', items: [] });
    const town = String(row.t || '').trim();
    if (town) townCounts.set(town, (townCounts.get(town) || 0) + 1);
    const phone = String(row.ph || '').trim();
    const tel = String(row.pt || '').trim();
    if (phone) withPhone += 1;
    total += 1;
    buckets.get(id)!.items.push({
      name,
      href,
      external: /^https?:/i.test(href),
      town,
      trade: info.subgroup || info.display || String(row.c || '').trim() || 'Business',
      phone,
      tel: tel.startsWith('tel:') ? tel : '',
    });
  }

  const groups = [...buckets.values()]
    .filter((group) => group.items.length > 0)
    .map((group) => ({ ...group, items: group.items.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })) }));

  const ordered = [...townOrder].filter((name) => townCounts.has(name));
  const extra = [...townCounts.keys()].filter((name) => !ordered.includes(name)).sort();
  const towns = [...ordered, ...extra].map((name) => ({ name, count: townCounts.get(name) || 0 }));

  return { total, withPhone, towns, groups };
}

/**
 * ItemList with the business name and profile URL only.
 * Address and phone stay in the HTML list. They are omitted here so the
 * script does not add hundreds of kilobytes to the phone page.
 */
export function directoryItemList(crawl: DirectoryCrawl, origin: string) {
  let position = 0;
  const itemListElement = crawl.groups.flatMap((group) =>
    group.items.map((item) => {
      position += 1;
      const url = item.external ? item.href : new URL(item.href || '/', origin).toString();
      return {
        '@type': 'ListItem',
        position,
        name: item.name,
        url,
      };
    }),
  );
  return {
    '@type': 'ItemList',
    '@id': `${new URL('/directory', origin).toString()}#businesses`,
    name: 'Bastrop County business directory',
    numberOfItems: itemListElement.length,
    itemListOrder: 'https://schema.org/ItemListOrderAscending',
    itemListElement,
  };
}

/** Sentences built only from counts. Used by the page, the meta description, and llms-full.txt. */
export function directoryFacts(crawl: DirectoryCrawl) {
  const towns = crawl.towns.map((town) => town.name).filter(Boolean);
  const lead = towns.slice(0, 3);
  const rest = towns.length - lead.length;
  const where = !lead.length
    ? 'Bastrop County'
    : rest > 0
      ? `${lead.join(', ')} and ${rest} more ${rest === 1 ? 'town' : 'towns'}`
      : lead.join(', ');
  const count = crawl.total.toLocaleString('en-US');
  const phones = crawl.withPhone.toLocaleString('en-US');
  return {
    headline: `Bastrop County’s free local business directory: ${count} businesses listed`,
    summary: `Covers ${where}.${crawl.withPhone ? ` ${phones} listings include a phone number.` : ''}`,
  };
}

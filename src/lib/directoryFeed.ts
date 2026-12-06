import { compareDirectory, directoryEntries, directoryNameKey, type DirectoryEntry } from '../data/directory';
import { isPlaceholderListing } from './directoryCrawl';
import { listLiveBusinesses, listSuppressedDirectoryNames, toDirectoryEntry } from './businessDb';
import { directoryAdditionEntries, isClosedDirectoryEntry, withGooglePhone } from './directoryFollow';

/**
 * Live D1 rows win. The chamber JSON fills names D1 has never stored.
 * status='hidden' and in_county=0 are suppressed, so a hide stays hidden
 * even when the same name is still in chamberDirectory.json.
 * When D1 is not bound or the query fails, the JSON snapshot is the directory.
 */
function hrefSlug(href: string) {
  if (!href || /^https?:/i.test(href)) return '';
  const path = href.split('?')[0].replace(/\/+$/, '');
  return (path.split('/').pop() || '').toLowerCase();
}

function publish(list: DirectoryEntry[]) {
  const open = list.filter((entry) => !isClosedDirectoryEntry(entry) && !isPlaceholderListing(entry)).map(withGooglePhone);
  const names = new Set(open.map((entry) => directoryNameKey(entry.name)));
  const slugs = new Set(open.map((entry) => hrefSlug(entry.href)).filter(Boolean));
  const extra = directoryAdditionEntries().filter((entry) => {
    const slug = hrefSlug(entry.href);
    return !names.has(directoryNameKey(entry.name)) && !slugs.has(slug);
  });
  return [...open, ...extra].sort(compareDirectory);
}

export async function loadDirectoryEntries(): Promise<DirectoryEntry[]> {
  const partners = directoryEntries.filter((entry) => entry.source === 'partner');
  const snapshot = directoryEntries.filter((entry) => entry.source !== 'partner');
  try {
    const suppressed = await listSuppressedDirectoryNames();
    if (!suppressed) return publish([...partners, ...snapshot]);
    const partnerNames = new Set(partners.map((entry) => directoryNameKey(entry.name)));
    const listed = (await listLiveBusinesses())
      .map(toDirectoryEntry)
      .filter((entry) => !partnerNames.has(directoryNameKey(entry.name)));
    const taken = new Set([...listed, ...partners].map((entry) => directoryNameKey(entry.name)));
    for (const name of suppressed) taken.add(directoryNameKey(name));
    const rest = snapshot.filter((entry) => !taken.has(directoryNameKey(entry.name)));
    return publish([...partners, ...listed, ...rest]);
  } catch {
    return publish([...partners, ...snapshot]);
  }
}

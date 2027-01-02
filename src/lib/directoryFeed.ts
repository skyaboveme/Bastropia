import { env } from 'cloudflare:workers';
import { compareDirectory, directoryEntries, directoryNameKey, type DirectoryEntry } from '../data/directory';
import { expireFeaturedCompListings, type OfferDb } from './featuredCompOffer';
import { isPlaceholderListing } from './directoryCrawl';
import { listLiveBusinesses, listSuppressedDirectoryNames, toDirectoryEntry, verifiedClaimKeys } from './businessDb';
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

function markOwned(list: DirectoryEntry[], keys: Set<string>) {
  if (!keys.size) return list;
  return list.map((entry) => {
    const slug = hrefSlug(entry.href);
    const owned = entry.ownerVerified || keys.has(entry.id) || (slug !== '' && keys.has(slug));
    return owned ? { ...entry, ownerVerified: true } : entry;
  });
}

function publish(list: DirectoryEntry[]) {
  const open = list
    .filter((entry) => !isClosedDirectoryEntry(entry) && !isPlaceholderListing(entry))
    .map((entry) => (entry.ownerVerified ? entry : withGooglePhone(entry)));
  const names = new Set(open.map((entry) => directoryNameKey(entry.name)));
  const slugs = new Set(open.map((entry) => hrefSlug(entry.href)).filter(Boolean));
  const extra = directoryAdditionEntries().filter((entry) => {
    const slug = hrefSlug(entry.href);
    return !names.has(directoryNameKey(entry.name)) && !slugs.has(slug);
  });
  return [...open, ...extra].sort(compareDirectory);
}

async function withClaims(list: DirectoryEntry[]) {
  const keys = await verifiedClaimKeys().catch(() => new Set<string>());
  return markOwned(publish(list), keys);
}

/** The directory list when D1 is not bound. Same filters as the live page's fallback. */
export function publishedDirectorySnapshot(): DirectoryEntry[] {
  const partners = directoryEntries.filter((entry) => entry.source === 'partner');
  const snapshot = directoryEntries.filter((entry) => entry.source !== 'partner');
  return publish([...partners, ...snapshot]);
}

export async function loadDirectoryEntries(): Promise<DirectoryEntry[]> {
  const db = (env as { DB?: OfferDb }).DB;
  if (db) await expireFeaturedCompListings(db, new Date().toISOString()).catch(() => ({ expired: 0, keptPaid: 0, charged: 0 }));
  const partners = directoryEntries.filter((entry) => entry.source === 'partner');
  const snapshot = directoryEntries.filter((entry) => entry.source !== 'partner');
  try {
    const suppressed = await listSuppressedDirectoryNames();
    if (!suppressed) return withClaims(publishedDirectorySnapshot());
    const partnerNames = new Set(partners.map((entry) => directoryNameKey(entry.name)));
    const listed = (await listLiveBusinesses())
      .map(toDirectoryEntry)
      .filter((entry) => !partnerNames.has(directoryNameKey(entry.name)));
    const taken = new Set([...listed, ...partners].map((entry) => directoryNameKey(entry.name)));
    for (const name of suppressed) taken.add(directoryNameKey(name));
    const rest = snapshot.filter((entry) => !taken.has(directoryNameKey(entry.name)));
    return withClaims([...partners, ...listed, ...rest]);
  } catch {
    return withClaims(publishedDirectorySnapshot());
  }
}

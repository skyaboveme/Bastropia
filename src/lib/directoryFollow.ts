import additionsFile from '../data/directoryAdditions.json' with { type: 'json' };
import phonesFile from '../data/directoryPhones.json' with { type: 'json' };
import closedFile from '../data/directoryClosed.json' with { type: 'json' };
import { directoryNameKey, type DirectoryEntry } from '../data/directory.ts';

type MapHours = { day: string; hours: string };

type Addition = {
  name: string;
  slug: string;
  category: string;
  town: string;
  address: string;
  phone: string;
  website: string | null;
  mapsUrl: string;
  rating: number | null;
  reviewCount: number | null;
  hours: MapHours[] | null;
  description: string;
  photo: string | null;
  ownerVerified?: boolean;
};

type ClosedRow = { slug: string; name: string; town: string };

const additions = additionsFile as Addition[];
const phones = phonesFile as Record<string, string>;
const closed = closedFile as ClosedRow[];

const closedSlugs = new Set(closed.map((row) => row.slug.toLowerCase()));
const closedByName = new Map(closed.map((row) => [directoryNameKey(row.name), row]));
const additionsBySlug = new Map(additions.map((row) => [row.slug.toLowerCase(), row]));

function hrefSlug(href: string | undefined) {
  if (!href || /^https?:/i.test(href)) return '';
  const path = href.split('?')[0].replace(/\/+$/, '');
  return (path.split('/').pop() || '').toLowerCase();
}

function telHref(phone: string) {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `tel:+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `tel:+${digits}`;
  return '';
}

export function isClosedDirectorySlug(slug: string | undefined) {
  return Boolean(slug && closedSlugs.has(slug.toLowerCase()));
}

/** Hide a closed listing whether the row comes from D1, the chamber snapshot, or /eats. */
export function isClosedDirectoryEntry(entry: { name: string; town?: string | null; href?: string }) {
  const slug = hrefSlug(entry.href);
  if (isClosedDirectorySlug(slug)) return true;
  const hit = closedByName.get(directoryNameKey(entry.name));
  if (!hit) return false;
  if (hit.town && entry.town && directoryNameKey(entry.town) !== directoryNameKey(hit.town)) return false;
  return true;
}

export function googlePhoneForSlug(slug: string | undefined) {
  if (!slug) return '';
  return phones[slug.toLowerCase()] || '';
}

export function additionBySlug(slug: string | undefined) {
  if (!slug) return null;
  return additionsBySlug.get(slug.toLowerCase()) ?? null;
}

export function additionMapForSlug(slug: string | undefined) {
  const row = additionBySlug(slug);
  if (!row) return null;
  return {
    slug: row.slug,
    name: row.name,
    town: row.town,
    mapsUrl: row.mapsUrl,
    rating: row.rating,
    reviewCount: row.reviewCount,
    hours: row.hours,
    phone: row.phone || null,
    address: row.address || null,
    website: row.website,
    photo: row.photo,
  };
}

function additionEntry(row: Addition): DirectoryEntry {
  return {
    id: `maps:${row.slug}`,
    name: row.name,
    category: row.category,
    place: row.address,
    town: row.town || null,
    phone: row.phone || undefined,
    phoneHref: telHref(row.phone),
    website: row.website,
    mapsUrl: row.mapsUrl,
    href: `/${row.slug}`,
    summary: row.description,
    source: 'listed',
    ownerVerified: row.ownerVerified === true,
  };
}

export function directoryAdditionEntries() {
  return additions.map(additionEntry);
}

/** Google number replaces the directory number on cards, eats, and detail pages. */
export function withGooglePhone(entry: DirectoryEntry): DirectoryEntry {
  const phone = googlePhoneForSlug(hrefSlug(entry.href));
  if (!phone || phone === (entry.phone || '').trim()) return entry;
  return { ...entry, phone, phoneHref: telHref(phone) || entry.phoneHref };
}

import maps from '../data/directoryMaps.json' with { type: 'json' };
import { directoryNameKey } from '../data/directory.ts';
import { additionMapForSlug, googlePhoneForSlug } from './directoryFollow.ts';

export type DirectoryMapHours = { day: string; hours: string };

export type DirectoryMap = {
  slug: string;
  name: string;
  town: string;
  mapsUrl: string;
  rating: number | null;
  reviewCount: number | null;
  hours: DirectoryMapHours[] | null;
  phone: string | null;
  address: string | null;
  website: string | null;
  photo: string | null;
};

export const DIRECTORY_MAPS_NOTE = 'Hours, ratings and some photos from Google Maps, updated Dec 1, 2026.';

const rows = maps as DirectoryMap[];

function nameKeys(name: string) {
  const full = directoryNameKey(name);
  const bare = directoryNameKey(name.replace(/\s*\([^)]*\)\s*/g, ' '));
  return [...new Set([full, bare].filter(Boolean))];
}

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

/** High and medium matches only. The JSON already drops low, none, and possible hits. */
export function directoryMapFor(input: { name: string; town?: string | null; href?: string }): DirectoryMap | null {
  const slug = hrefSlug(input.href);
  const added = additionMapForSlug(slug);
  if (added) return added;
  if (slug) {
    const bySlug = rows.filter((row) => row.slug.toLowerCase() === slug);
    if (bySlug.length === 1) return bySlug[0];
  }
  const want = new Set(nameKeys(input.name));
  let hits = rows.filter((row) => nameKeys(row.name).some((key) => want.has(key)));
  if (input.town) {
    const townKey = directoryNameKey(input.town);
    const inTown = hits.filter((row) => directoryNameKey(row.town) === townKey);
    if (inTown.length) hits = inTown;
  }
  if (hits.length <= 1) return hits[0] ?? null;
  const exact = hits.filter((row) => directoryNameKey(row.name) === directoryNameKey(input.name));
  return (exact.length === 1 ? exact[0] : hits[0]) ?? null;
}

export function directoryMapBySlug(slug: string | undefined) {
  if (!slug) return null;
  const key = slug.toLowerCase();
  return additionMapForSlug(key) || rows.find((row) => row.slug.toLowerCase() === key) || null;
}

export function mapsRatingLabel(rating: number | null | undefined, reviewCount: number | null | undefined) {
  if (rating == null) return '';
  const count = reviewCount == null ? '' : ` (${reviewCount.toLocaleString('en-US')})`;
  return `★ ${rating}${count}`;
}

export type DirectoryMapFill = {
  phone: string;
  phoneHref: string;
  place: string;
  website: string;
  logo: string;
  photoCredit: string;
  hoursWeek: DirectoryMapHours[] | null;
  rating: number | null;
  reviewCount: number | null;
  ratingUrl: string;
};

/**
 * Fill empty directory fields from a high/medium Maps match.
 * An existing phone, address, website, hours string, or logo is left as-is.
 */
export function fillDirectoryFields(entry: {
  name: string;
  town?: string | null;
  href: string;
  phone?: string;
  phoneHref?: string;
  website?: string | null;
  place?: string;
  hours?: string;
  logo?: string;
  ownerVerified?: boolean;
}): DirectoryMapFill {
  const rec = directoryMapFor(entry);
  const phone = (entry.phone || '').trim();
  const place = (entry.place || '').trim();
  const website = (entry.website || '').trim();
  const hours = (entry.hours || '').trim();
  const logo = (entry.logo || '').trim();
  if (entry.ownerVerified) {
    return {
      phone,
      phoneHref: entry.phoneHref || telHref(phone),
      place,
      website: '',
      logo: logo || rec?.photo || '',
      photoCredit: !logo && rec?.photo ? 'Photo: Google Maps' : '',
      hoursWeek: null,
      rating: rec?.rating ?? null,
      reviewCount: rec?.reviewCount ?? null,
      ratingUrl: rec?.rating != null && rec.mapsUrl ? rec.mapsUrl : '',
    };
  }
  const override = googlePhoneForSlug(hrefSlug(entry.href) || rec?.slug);
  const filledPhone = override || phone || (rec?.phone || '').trim();
  const showHours = !hours && !!rec?.hours?.length;
  return {
    phone: filledPhone,
    phoneHref: override || !phone ? telHref(filledPhone) : entry.phoneHref || telHref(phone),
    place: place || (rec?.address || '').trim(),
    website: website ? '' : (rec?.website || '').trim(),
    logo: logo || rec?.photo || '',
    photoCredit: !logo && rec?.photo ? 'Photo: Google Maps' : '',
    hoursWeek: showHours ? rec!.hours : null,
    rating: rec?.rating ?? null,
    reviewCount: rec?.reviewCount ?? null,
    ratingUrl: rec?.rating != null && rec.mapsUrl ? rec.mapsUrl : '',
  };
}

export function mapsSchemaExtras(rec: DirectoryMap | null, hasDirectoryHours: boolean) {
  if (!rec) return {};
  const extra: Record<string, unknown> = {};
  if (rec.rating != null) {
    extra.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: rec.rating,
      ...(rec.reviewCount != null ? { reviewCount: rec.reviewCount } : {}),
    };
  }
  if (!hasDirectoryHours && rec.hours?.length) {
    extra.openingHours = rec.hours.map((day) => `${day.day} ${day.hours}`);
  }
  return extra;
}

import { directoryNameKey, type DirectoryEntry } from '../data/directory.ts';
import { loadDirectoryEntries } from './directoryFeed.ts';
import { directoryMapBySlug, directoryMapFor, mapsRatingLabel, type DirectoryMap } from './directoryMaps.ts';
import { eatsMapBySlug, type EatsMap } from './eatsMaps.ts';
import liveGap from '../data/eatsLiveGap.json' with { type: 'json' };

export type ListingView = {
  name: string;
  category: string;
  town: string;
  phone: string;
  tel: string;
  website: string;
  address: string;
  photo: string;
  photoCredit: string;
  ratingLabel: string;
  ratingUrl: string;
  hoursText: string;
  hoursWeek: { day: string; hours: string }[] | null;
  slug: string;
  id: string;
  ownerVerified: boolean;
};

function hrefSlug(href: string | undefined) {
  if (!href || /^https?:/i.test(href)) return '';
  return (href.split('?')[0].replace(/\/+$/, '').split('/').pop() || '').toLowerCase();
}

function telHref(phone: string) {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `tel:+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `tel:+${digits}`;
  return digits ? `tel:${digits}` : '';
}

function fromParts(input: {
  slug: string;
  name: string;
  category: string;
  town: string;
  phone?: string;
  website?: string | null;
  address?: string;
  photo?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  mapsUrl?: string;
  hours?: { day: string; hours: string }[] | null;
  hoursText?: string;
  id?: string;
  ownerVerified?: boolean;
}): ListingView {
  const phone = (input.phone || '').trim();
  const ratingLabel = mapsRatingLabel(input.rating, input.reviewCount);
  return {
    slug: input.slug,
    name: input.name,
    category: input.category || 'Business',
    town: input.town || '',
    phone,
    tel: telHref(phone),
    website: (input.website || '').trim(),
    address: (input.address || '').trim(),
    photo: input.photo || '',
    photoCredit: input.photo ? 'Photo: Google Maps' : '',
    ratingLabel,
    ratingUrl: ratingLabel && input.mapsUrl ? input.mapsUrl : '',
    hoursText: (input.hoursText || '').trim(),
    hoursWeek: input.hoursText?.trim() ? null : input.hours?.length ? input.hours : null,
    id: input.id || '',
    ownerVerified: Boolean(input.ownerVerified),
  };
}

function viewFromEntry(entry: DirectoryEntry, map: DirectoryMap | EatsMap | null, slug: string, photoBase = '/images/directory/maps/'): ListingView {
  const photo = map && 'photo' in map && map.photo
    ? map.photo.startsWith('/')
      ? map.photo
      : `${photoBase}${map.photo}`
    : '';
  const owned = Boolean(entry.ownerVerified);
  return fromParts({
    slug,
    name: entry.name,
    category: entry.category,
    town: entry.town || map?.town || '',
    phone: owned ? entry.phone || '' : entry.phone || (map && 'phone' in map ? map.phone || '' : ''),
    website: owned ? entry.website || '' : entry.website || (map && 'website' in map ? map.website : ''),
    address: owned ? entry.place || '' : entry.place || (map && 'address' in map ? map.address || '' : ''),
    photo,
    rating: map?.rating,
    reviewCount: map?.reviewCount,
    mapsUrl: map?.mapsUrl,
    hoursText: entry.hours || '',
    hours: owned ? null : map?.hours,
    id: entry.id,
    ownerVerified: owned,
  });
}

export async function directoryViewBySlug(slug: string): Promise<ListingView | null> {
  const key = slug.toLowerCase();
  const entries = await loadDirectoryEntries();
  const map = directoryMapBySlug(key);
  const entry =
    entries.find((item) => hrefSlug(item.href) === key) ||
    (map
      ? entries.find((item) => {
          const sameName = directoryNameKey(item.name) === directoryNameKey(map.name);
          if (!sameName) return false;
          if (!map.town || !item.town) return true;
          return directoryNameKey(item.town) === directoryNameKey(map.town);
        })
      : undefined);
  if (entry) return viewFromEntry(entry, map || directoryMapFor(entry), key);
  if (!map) return null;
  return fromParts({
    slug: key,
    name: map.name,
    category: 'Business',
    town: map.town,
    phone: map.phone || '',
    website: map.website,
    address: map.address || '',
    photo: map.photo,
    rating: map.rating,
    reviewCount: map.reviewCount,
    mapsUrl: map.mapsUrl,
    hours: map.hours,
  });
}

type Gap = { name: string; href: string; category: string; town: string; place: string; phone: string; website: string | null };

export async function eatsViewBySlug(slug: string): Promise<ListingView | null> {
  const key = slug.toLowerCase();
  const map = eatsMapBySlug(key);
  const entries = await loadDirectoryEntries();
  const entry =
    entries.find((item) => hrefSlug(item.href) === key) ||
    (map
      ? entries.find((item) => directoryNameKey(item.name) === directoryNameKey(map.name) && (!map.town || !item.town || directoryNameKey(item.town) === directoryNameKey(map.town)))
      : undefined);
  if (entry && map) return viewFromEntry(entry, map, key, '/images/eats/maps/');
  if (entry && !map) {
    const found = directoryMapFor(entry);
    return viewFromEntry(entry, found, key, found?.photo?.startsWith('/images/eats/') ? '' : '/images/directory/maps/');
  }
  const gap = (liveGap as Gap[]).find((item) => hrefSlug(item.href) === key);
  if (gap) {
    return fromParts({
      slug: key,
      name: gap.name,
      category: gap.category,
      town: gap.town,
      phone: gap.phone,
      website: gap.website,
      address: gap.place,
      photo: map?.photo ? `/images/eats/maps/${map.photo}` : '',
      rating: map?.rating,
      reviewCount: map?.reviewCount,
      mapsUrl: map?.mapsUrl,
      hours: map?.hours,
    });
  }
  if (!map) return null;
  return fromParts({
    slug: key,
    name: map.name,
    category: 'Restaurant',
    town: map.town,
    photo: map.photo ? `/images/eats/maps/${map.photo}` : '',
    rating: map.rating,
    reviewCount: map.reviewCount,
    mapsUrl: map.mapsUrl,
    hours: map.hours,
  });
}

/**
 * Who belongs on /eats, and which image the card may use.
 * Category comes from the directory's Food & Drink group. A name that merely
 * contains "bar" or "food" (a barber, a realtor named Barbara, a food pantry)
 * is not a restaurant.
 */

import { businesses, type Business } from '../data/businesses.ts';
import { eatsPhotos, type EatsPhoto } from '../data/eatsPhotos.ts';
import { directoryNameKey } from '../data/directory.ts';
import { publicCategoryFor } from '../data/directoryCategories.ts';

export function isEatPlace(entry: { category: string }) {
  return publicCategoryFor(entry.category).slug === 'food-drink';
}

export type EatImage = {
  src: string;
  alt: string;
  kind: 'photo' | 'logo';
  credit?: string;
};

function partnerFor(entry: { name?: string; partnerSlug?: string }, partners: readonly Business[]) {
  if (entry.partnerSlug) {
    const bySlug = partners.find((item) => item.slug === entry.partnerSlug);
    if (bySlug) return bySlug;
  }
  if (!entry.name) return undefined;
  const key = directoryNameKey(entry.name);
  return partners.find((item) => directoryNameKey(item.name) === key);
}

export function eatListingImage(
  entry: { name?: string; partnerSlug?: string; logo?: string },
  partners: readonly Business[] = businesses,
  photos: Record<string, EatsPhoto> = eatsPhotos,
): EatImage | null {
  const partner = partnerFor(entry, partners);
  if (partner?.hero?.src) return { src: partner.hero.src, alt: partner.hero.alt || '', kind: 'photo' };
  const curated = entry.name ? photos[directoryNameKey(entry.name)] : undefined;
  if (curated?.kind === 'photo') {
    return { src: curated.src, alt: curated.alt, kind: 'photo', credit: curated.credit };
  }
  if (partner?.logo?.src) return { src: partner.logo.src, alt: '', kind: 'logo' };
  if (entry.logo) return { src: entry.logo, alt: '', kind: 'logo' };
  if (curated) return { src: curated.src, alt: curated.alt, kind: curated.kind, credit: curated.credit };
  return null;
}

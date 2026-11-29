/**
 * Who belongs on /eats, and which image the card may use.
 * Category comes from the directory's Food & Drink group. A name that merely
 * contains "bar" or "food" (a barber, a realtor named Barbara, a food pantry)
 * is not a restaurant.
 */

import { businesses, type Business } from '../data/businesses.ts';
import { publicCategoryFor } from '../data/directoryCategories.ts';

export function isEatPlace(entry: { category: string }) {
  return publicCategoryFor(entry.category).slug === 'food-drink';
}

export type EatImage = {
  src: string;
  alt: string;
  kind: 'photo' | 'logo';
};

export function eatListingImage(
  entry: { partnerSlug?: string; logo?: string },
  partners: readonly Business[] = businesses,
): EatImage | null {
  if (entry.partnerSlug) {
    const business = partners.find((item) => item.slug === entry.partnerSlug);
    if (business?.hero?.src) return { src: business.hero.src, alt: business.hero.alt || '', kind: 'photo' };
    if (business?.logo?.src) return { src: business.logo.src, alt: '', kind: 'logo' };
  }
  if (entry.logo) return { src: entry.logo, alt: '', kind: 'logo' };
  return null;
}

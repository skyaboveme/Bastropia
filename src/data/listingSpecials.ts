/**
 * Specials for a featured directory or Eats listing.
 *
 * Match `slug` to the public page: `bastrop-bookkeeping-and-tax-services`
 * for /directory/bastrop-bookkeeping-and-tax-services (and /bastrop-bookkeeping-and-tax-services),
 * or `anita-s-mexican-restaurant` for /eats/anita-s-mexican-restaurant.
 *
 * Set `featured` to true and list `specials`. A featured listing with an empty
 * list still gets the highlighted Specials card. Leave the business out, or
 * set featured to false, and the page shows the Get Featured placeholder.
 *
 * price and validThrough are optional. validThrough is a calendar date, YYYY-MM-DD.
 */
export type ListingSpecial = {
  title: string;
  description: string;
  price?: string;
  validThrough?: string;
  image?: { src: string; alt: string };
};

export type FeaturedListingSpecials = {
  slug: string;
  featured?: boolean;
  specials: ListingSpecial[];
};

export const listingSpecials: FeaturedListingSpecials[] = [];

export function specialsForSlug(slug: string | undefined): { featured: boolean; specials: ListingSpecial[] } {
  if (!slug) return { featured: false, specials: [] };
  const row = listingSpecials.find((item) => item.slug.toLowerCase() === slug.toLowerCase());
  if (!row) return { featured: false, specials: [] };
  return { featured: row.featured === true, specials: row.specials || [] };
}

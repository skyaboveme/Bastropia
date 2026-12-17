/**
 * Which directory and Eats listing pages ask to be indexed.
 *
 * A listing is indexable when any of these is true:
 * - an owner has a verified claim (ownerVerified, or D1 claimed / claim_status verified)
 * - it is featured: listingSpecials featured, a featured/spotlight/charter tier, or a dated featured override
 * - it is a paid partner (source 'partner', or it links to a published partner page)
 * - it carries its own description, written by an owner or the chamber, not a generated line
 *
 * Everything else is an auto-generated maps or chamber row. It renders with
 * noindex, follow and stays out of every sitemap.
 */

const paidTiers = new Set(['featured', 'spotlight', 'charter', 'premium', 'sponsored']);

/** "An antique store in Bastrop." and similar lines built from category and town. */
const generatedLine = /^(an?\s+)?[^.]{1,80}\s+in\s+[^.]{1,60}\.?$/i;

/**
 * True when the text reads like a real description: at least 80 characters,
 * not a generated "X in Town." line, and not a " · " list of category, place, and phone
 * (the chamber fallback when a member has no summary).
 */
export function hasOwnDescription(text: string | null | undefined) {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (value.length < 80) return false;
  if (generatedLine.test(value)) return false;
  if (value.includes(' · ')) return false;
  return true;
}

export type ListingIndexInput = {
  ownerVerified?: boolean;
  featured?: boolean;
  tier?: string | null;
  source?: string | null;
  partnerHref?: string | null;
  description?: string | null;
};

export function listingIndexable(input: ListingIndexInput) {
  if (input.ownerVerified) return true;
  if (input.featured) return true;
  if (paidTiers.has(String(input.tier ?? '').trim().toLowerCase())) return true;
  if (input.source === 'partner') return true;
  if (input.partnerHref) return true;
  return hasOwnDescription(input.description);
}

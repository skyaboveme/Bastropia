/**
 * Live Stripe Checkout links. Copied from the live payment links on the
 * Bastropia Stripe account. Same-tab links use rel="noopener".
 * Event upgrades are the Dec 10 links. Signed-in members can pass
 * prefilled_promo_code=BASTROPIAMEMBER.
 *
 * partnerPagePayUrl is still the previous $199/year Stripe payment link.
 * The Partner Page price on the site is $499/year. Do not merge a $499
 * button that still points here. Replace this URL with the $499/year
 * payment link before the buttons go live, or a $499 button charges $199.
 */
export const featuredBusinessPayUrl = 'https://buy.stripe.com/5kQ28s7DGh2SaiQ7VY2B20f';
export const pageSponsorPayUrl = 'https://buy.stripe.com/8x214o8HKfYOgHe3FI2B20h';
export const siteBannerPayUrl = 'https://buy.stripe.com/3cI14o0be8wm3Us4JM2B20g';
/** Previous $199/year link. Swap for the $499/year Stripe link before merge. */
export const partnerPagePayUrl = 'https://buy.stripe.com/3cI14o7DG4g6ez6ekm2B20i';
export const anchorPayUrl = 'https://buy.stripe.com/8x28wQ8HK27Y0Ig6RU2B20j';

/** One checkout for every page. The form still records which page. */
export const placementPayUrl = {
  'front-banner': pageSponsorPayUrl,
  'news-banner': pageSponsorPayUrl,
  'scores-banner': pageSponsorPayUrl,
  'event-banner': pageSponsorPayUrl,
  'weather-banner': pageSponsorPayUrl,
  'weekend-banner': pageSponsorPayUrl,
  'home-banner': siteBannerPayUrl,
  anchor: anchorPayUrl,
} as const;

export const eventPayUrl = {
  spotlight: 'https://buy.stripe.com/fZu5kEcY07si8aI7VY2B20k',
  featured: 'https://buy.stripe.com/7sYfZi8HK8wm76E6RU2B20l',
  'lost-pines': 'https://buy.stripe.com/8x2cN6f685ka76E9022B20m',
} as const;

export const directoryPayUrl = {
  featured: featuredBusinessPayUrl,
  spotlight: 'https://buy.stripe.com/7sYfZie24aEu8aI7VY2B203',
  partner: partnerPagePayUrl,
} as const;

export type PlacementPayId = keyof typeof placementPayUrl;
export type EventPayId = keyof typeof eventPayUrl;

export function payRel() {
  return 'noopener' as const;
}

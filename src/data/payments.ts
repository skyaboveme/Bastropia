/**
 * Live Stripe Checkout links. Copied from the live payment links on the
 * Bastropia Stripe account. Same-tab links use rel="noopener".
 * Event upgrades stay on their existing links. Those links do not accept
 * the member promo code.
 */
export const featuredBusinessPayUrl = 'https://buy.stripe.com/5kQ28s7DGh2SaiQ7VY2B20f';
export const pageSponsorPayUrl = 'https://buy.stripe.com/8x214o8HKfYOgHe3FI2B20h';
export const siteBannerPayUrl = 'https://buy.stripe.com/3cI14o0be8wm3Us4JM2B20g';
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
  spotlight: 'https://buy.stripe.com/00waEY7DGbIyaiQ6RU2B20c',
  featured: 'https://buy.stripe.com/fZucN6bTWbIy3Us0tw2B20d',
  'lost-pines': 'https://buy.stripe.com/5kQ14ocY09Aq1Mkb8a2B20e',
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

/**
 * Live Stripe Checkout links. Copied from the live payment links on the
 * Bastropia Stripe account (the `url` field). Charter stays in directoryAds.ts.
 * Same-tab links use rel="noopener".
 */
export const placementPayUrl = {
  'front-banner': 'https://buy.stripe.com/8x24gAgacaEuaiQ2BE2B205',
  'news-banner': 'https://buy.stripe.com/aFa00k7DG27Y2Qo5NQ2B206',
  'scores-banner': 'https://buy.stripe.com/5kQ14o7DG3c21Mkgsu2B207',
  'event-banner': 'https://buy.stripe.com/8x28wQ4ru6oe4Yw9022B208',
  'weather-banner': 'https://buy.stripe.com/aFa4gAcY0fYOcqY1xA2B209',
  'weekend-banner': 'https://buy.stripe.com/eVq3cwcY04g676Ea462B20b',
  'home-banner': 'https://buy.stripe.com/14AeVe0be6oeez69022B20a',
} as const;

export const eventPayUrl = {
  spotlight: 'https://buy.stripe.com/00waEY7DGbIyaiQ6RU2B20c',
  featured: 'https://buy.stripe.com/fZucN6bTWbIy3Us0tw2B20d',
  'lost-pines': 'https://buy.stripe.com/5kQ14ocY09Aq1Mkb8a2B20e',
} as const;

export const directoryPayUrl = {
  featured: 'https://buy.stripe.com/5kQ7sM4ru6oe76E0tw2B201',
  featuredFounding: 'https://buy.stripe.com/cNi00k6zC7siez6a462B202',
  spotlight: 'https://buy.stripe.com/7sYfZie24aEu8aI7VY2B203',
  spotlightFounding: 'https://buy.stripe.com/5kQ8wQ0be7sicqYb8a2B204',
} as const;

export type PlacementPayId = keyof typeof placementPayUrl;
export type EventPayId = keyof typeof eventPayUrl;

export function payRel() {
  return 'noopener' as const;
}

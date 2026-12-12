/**
 * Live Stripe Checkout links on the Bastropia Stripe account
 * (acct_1UlCRE2Mz6YTi9oq). Same-tab links use rel="noopener".
 * Signed-in members can pass prefilled_promo_code=BASTROPIAMEMBER.
 */
export const featuredBusinessPayUrl = 'https://buy.stripe.com/4gMbIU4rw6OP8i92tU7kc00';
export const pageSponsorPayUrl = 'https://buy.stripe.com/6oU8wI5vA2yzfKB5G67kc02';
export const siteBannerPayUrl = 'https://buy.stripe.com/00wbIUbTY7ST2XPecC7kc03';
export const partnerPagePayUrl = 'https://buy.stripe.com/fZudR29LQ5KL6a11pQ7kc04';
export const anchorPayUrl = 'https://buy.stripe.com/5kQ00ce26c99eGx8Si7kc05';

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
  spotlight: 'https://buy.stripe.com/14AcMY1fkb551TLb0q7kc06',
  featured: 'https://buy.stripe.com/fZueV60bgb5541T2tU7kc07',
  'lost-pines': 'https://buy.stripe.com/eVq8wIaPUb556a12tU7kc08',
} as const;

export const directoryPayUrl = {
  featured: featuredBusinessPayUrl,
  spotlight: 'https://buy.stripe.com/8x214g5vA0qraqhd8y7kc01',
  partner: partnerPagePayUrl,
} as const;

export type PlacementPayId = keyof typeof placementPayUrl;
export type EventPayId = keyof typeof eventPayUrl;

export function payRel() {
  return 'noopener' as const;
}

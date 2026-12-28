/**
 * Live Stripe Checkout links on the Bastropia Stripe account
 * (acct_1UlCRE2Mz6YTi9oq). Same-tab links use rel="noopener".
 * Signed-in members can pass prefilled_promo_code=BASTROPIAMEMBER.
 *
 * Dec 28, 2026 price sheet: keep a live Payment Link only where the list
 * price did not change (Partner Page $499/year, Featured Business $19.95/mo,
 * Event Spotlight $19.95). Changed-price products currently send buyers to
 * the invoice form. The old higher-priced links stay in legacyPaymentLinks
 * and must be replaced, then deactivated, before this ships.
 */

export const featuredBusinessPayUrl = 'https://buy.stripe.com/4gMbIU4rw6OP8i92tU7kc00';
export const partnerPagePayUrl = 'https://buy.stripe.com/fZudR29LQ5KL6a11pQ7kc04';

/** Invoice form until a $60/month Page Sponsor Payment Link is live. */
export const pageSponsorPayUrl = '/advertise?placement=front-banner#ad-form';
/** Invoice form until a $60/month Run of Site Payment Link is live. */
export const siteBannerPayUrl = '/advertise?placement=home-banner#ad-form';
/** Invoice form until a $55 Anchor mention Payment Link is live. */
export const anchorPayUrl = '/advertise?placement=anchor#ad-form';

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
  featured: '/upgrade?tier=featured',
  'lost-pines': '/upgrade?tier=lost-pines',
} as const;

export const directoryPayUrl = {
  featured: featuredBusinessPayUrl,
  spotlight: '/advertise?product=spotlight#directory',
  partner: partnerPagePayUrl,
} as const;

/**
 * Old Payment Links and Price IDs that still charge the previous list price.
 * Do not send buyers here. Replace each URL in this file, then deactivate
 * the old link and Price ID in Stripe.
 */
export const legacyPaymentLinks = [
  {
    product: 'Directory tile Spotlight',
    oldPrice: '$99/month',
    newPrice: '$25/month',
    url: 'https://buy.stripe.com/8x214g5vA0qraqhd8y7kc01',
    priceId: 'price_1Ult6i2Mz6YTi9oqEBH5Hg5U',
  },
  {
    product: 'Directory Category / Town banner',
    oldPrice: '$75/month (town banners had no listed price)',
    newPrice: '$40/month',
    url: '',
    priceId: '',
  },
  {
    product: 'Run of Site banner',
    oldPrice: '$100/month',
    newPrice: '$60/month',
    url: 'https://buy.stripe.com/00wbIUbTY7ST2XPecC7kc03',
    priceId: 'price_1Ult6t2Mz6YTi9oqAnxXmSt7',
  },
  {
    product: 'Page Sponsors',
    oldPrice: '$100/month',
    newPrice: '$60/month',
    url: 'https://buy.stripe.com/6oU8wI5vA2yzfKB5G67kc02',
    priceId: 'price_1Ult6o2Mz6YTi9oqDBxfnbUY',
  },
  {
    product: 'Anchor mention',
    oldPrice: '$99 one-time',
    newPrice: '$55 one-time',
    url: 'https://buy.stripe.com/5kQ00ce26c99eGx8Si7kc05',
    priceId: 'price_1Ult742Mz6YTi9oq2XEaXrqM',
  },
  {
    product: 'Event Featured',
    oldPrice: '$59 / 30 days',
    newPrice: '$45 / 30 days',
    url: 'https://buy.stripe.com/fZueV60bgb5541T2tU7kc07',
    priceId: 'price_1Ult7T2Mz6YTi9oqDF8yVTUx',
  },
  {
    product: 'Lost Pines',
    oldPrice: '$119 / 30 days',
    newPrice: '$75/month',
    url: 'https://buy.stripe.com/eVq8wIaPUb556a12tU7kc08',
    priceId: 'price_1Ult7a2Mz6YTi9oqa7uGFUHK',
  },
] as const;

export type PlacementPayId = keyof typeof placementPayUrl;
export type EventPayId = keyof typeof eventPayUrl;

export function payRel() {
  return 'noopener' as const;
}

export function isStripeCheckout(href: string) {
  return href.startsWith('https://buy.stripe.com/');
}

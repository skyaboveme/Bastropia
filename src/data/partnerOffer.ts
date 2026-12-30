/**
 * Sales facts for /partner-page.
 *
 * partnerOfferCta and partnerPagePayUrl are the same $499/year Stripe link
 * (price_1Ult6z2Mz6YTi9oqjKEYzqsM). partnerOfferInquiry is the request form,
 * which does not charge a card.
 */

export const partnerOfferPath = '/partner-page';

/** $499/year checkout. */
export const partnerOfferCta = 'https://buy.stripe.com/fZudR29LQ5KL6a11pQ7kc04';

export const partnerOfferCtaLabel = 'Get your Partner Page for $499/year';

/** Request form. Nothing is charged there. */
export const partnerOfferInquiry = '/advertise?product=partner#partner-page';

export const partnerOfferTitle = 'Partner Page, $499 a year';

export const partnerOfferDescription =
  'A custom page on bastropia.com for $499 a year, with Featured Business and a Run of Site banner in the shared rotation.';

/** Headline price for the bundle, in dollars. */
export const partnerOfferPrice = 499;

/** Stand-alone prices, in cents, so the comparison does not drift. */
const partnerPageCents = 19900;
const featuredYearCents = 23940;
const bannerYearCents = 72000;
const bundleCents = partnerOfferPrice * 100;

export const partnerPageStandalone = partnerPageCents / 100;
export const featuredMonthly = 19.95;
export const featuredYear = featuredYearCents / 100;
export const bannerMonthly = 60;
export const bannerYear = bannerYearCents / 100;
export const spotlightPrice = 19.95;

export const standaloneTotal = (partnerPageCents + featuredYearCents + bannerYearCents) / 100;
export const partnerOfferSavings = (partnerPageCents + featuredYearCents + bannerYearCents - bundleCents) / 100;
export const partnerOfferSavingsPercent = Math.round((partnerOfferSavings / standaloneTotal) * 100);

export const partnerOfferRows = [
  {
    name: 'Partner Page',
    detail: 'The custom page on its own.',
    alone: partnerPageStandalone,
    included: 'Included',
  },
  {
    name: 'Featured Business',
    detail: '12 months at $19.95 a month.',
    alone: featuredYear,
    included: 'Included',
  },
  {
    name: 'Run of Site banner',
    detail: 'Shared rotation across bastropia.com, 12 months at $60 a month.',
    alone: bannerYear,
    included: 'Included',
  },
] as const;

/** Live examples, with the two fullest pages first. */
export const partnerExampleOrder = ['stringprairie', '602', 'mrbrew', 'bastropmobile', 'lostpines', 'rosatex', 'barron', 'barefoot'] as const;

export const partnerExampleNotes: Record<(typeof partnerExampleOrder)[number], string> = {
  stringprairie: 'Heating and air in Rosanky. Photos, services, hours, a map, and a book-online button.',
  '602': 'A restaurant on Main Street in Bastrop. Hours, photos, and menu highlights.',
  mrbrew: 'A drive-thru coffee shop on Loop 150 in Bastrop. Hours, photos, and menu highlights.',
  bastropmobile: 'Mobile repair in Bastrop. Hours, photos, services, and a phone number.',
  lostpines: 'A dealer in Bastrop, with sales hours, service hours, and a shop-inventory button.',
  rosatex: 'Lawn care out of Rosanky, with services and a request-a-quote button.',
  barron: 'A custom home builder, with hours, photos, and services.',
  barefoot: 'A flower farm and shop in Rosanky, with photos and services.',
};

export function insertPartnerOfferPage<T extends { path: string }>(pages: T[], offer: T): T[] {
  if (pages.some((entry) => entry.path === offer.path)) return pages;
  const advertise = pages.findIndex((entry) => entry.path === '/advertise');
  if (advertise === -1) return [...pages, offer];
  return [...pages.slice(0, advertise + 1), offer, ...pages.slice(advertise + 1)];
}

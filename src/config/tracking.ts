/** Steve's Meta pixel. Change it here and nowhere else. */
export const metaPixelId = '244422406417050';

/**
 * Checkout return slugs. These follow the plan ids in ownerPlans and the
 * directory Spotlight placement. List prices, not the member promo.
 */
export const purchasePlans = [
  { slug: 'featured-business', name: 'Bastropia Featured Business', value: 19.95 },
  { slug: 'directory-spotlight', name: 'Directory Spotlight', value: 99 },
  { slug: 'page-sponsor', name: 'Page sponsor', value: 100 },
  { slug: 'site-banner', name: 'Run of Site banner', value: 100 },
  { slug: 'partner-page', name: 'Partner page', value: 199 },
  { slug: 'anchor', name: 'Anchor mention', value: 99 },
  { slug: 'event-spotlight', name: 'Event Spotlight', value: 19.95 },
  { slug: 'event-featured', name: 'Event Featured', value: 59 },
  { slug: 'event-lost-pines', name: 'Event Lost Pines', value: 119 },
] as const;

export type PurchasePlanSlug = (typeof purchasePlans)[number]['slug'];

export function purchasePlan(slug: string) {
  return purchasePlans.find((plan) => plan.slug === slug);
}

export function purchaseThanks(slug: string) {
  const plan = purchasePlan(slug);
  if (!plan) {
    return {
      title: 'Thank you',
      message: 'Your payment reached Bastropia. We will email the address you used at checkout. The receipt comes from Stripe.',
    };
  }
  const message: Record<PurchasePlanSlug, string> = {
    'featured-business': 'Thank you for Bastropia Featured Business. We will email you to finish the listing. The receipt comes from Stripe.',
    'directory-spotlight': 'Thank you for the directory Spotlight. We will email you to place the tile. The receipt comes from Stripe.',
    'page-sponsor': 'Thank you for sponsoring a page. We will confirm the page and the dates by email. The receipt comes from Stripe.',
    'site-banner': 'Thank you for the Run of Site banner. We will confirm the dates by email. The receipt comes from Stripe.',
    'partner-page': 'Thank you for the partner page. We will email you to build it. The receipt comes from Stripe.',
    anchor: "Thank you for the anchor mention. We will place it in that day's news and email you. The receipt comes from Stripe.",
    'event-spotlight': 'Thank you for Event Spotlight. We will apply it to the event and email you. The receipt comes from Stripe.',
    'event-featured': 'Thank you for Event Featured. We will put it up and email you. The receipt comes from Stripe.',
    'event-lost-pines': 'Thank you for Event Lost Pines. We will give it the county-wide push and email you. The receipt comes from Stripe.',
  };
  return { title: `Thank you for ${plan.name}`, message: message[plan.slug] };
}

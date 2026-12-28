import { directoryPayUrl, eventPayUrl, partnerPagePayUrl, placementPayUrl, siteBannerPayUrl } from '../data/payments.ts';
import { planFromStripePrice, priceIdsIn } from './stripeWebhook.ts';

/** Promo on the Dec 10 checkout links, including the event upgrades. */
export const memberPromoCode = 'BASTROPIAMEMBER';

export const ownerPlans = [
  { id: 'featured-business', name: 'Bastropia Featured Business', price: '$19.95/mo', memberPrice: '$15.96/mo', href: directoryPayUrl.featured, promo: true },
  { id: 'page-sponsor', name: 'Page sponsor', price: '$60/mo', memberPrice: '$48/mo', href: placementPayUrl['front-banner'], promo: true },
  { id: 'site-banner', name: 'Run of Site banner', price: '$60/mo', memberPrice: '$48/mo', href: siteBannerPayUrl, promo: true },
  { id: 'partner-page', name: 'Partner page', price: '$499/year', memberPrice: '$399.20/year', href: partnerPagePayUrl, promo: true },
  { id: 'anchor', name: 'Anchor mention', price: '$55', memberPrice: '$44', href: placementPayUrl.anchor, promo: true },
  { id: 'event-spotlight', name: 'Event Spotlight', price: '30 days · $19.95', memberPrice: '30 days · $15.96', href: eventPayUrl.spotlight, promo: true },
  { id: 'event-featured', name: 'Event Featured', price: '30 days · $45', memberPrice: '30 days · $36', href: eventPayUrl.featured, promo: true },
  { id: 'event-lost-pines', name: 'Event Lost Pines', price: '$75/mo', memberPrice: '$60/mo', href: eventPayUrl['lost-pines'], promo: true },
] as const;

export type OwnerPlanId = (typeof ownerPlans)[number]['id'];

/** Past charges still resolve when the webhook has an amount and no new price id. */
const amountPlan: Record<number, string> = {
  1995: 'featured-business',
  1596: 'featured-business',
  3900: 'featured',
  2500: 'featured-founding',
  9900: 'spotlight',
  6900: 'spotlight-founding',
  59900: 'charter',
  25000: 'site-banner',
  /** Past $199/year charges, list and member. */
  19900: 'partner-page',
  15920: 'partner-page',
  /** Current $499/year list price and the 20% member price ($399.20). */
  49900: 'partner-page',
  39920: 'partner-page',
  3500: 'event-spotlight',
  8900: 'event-featured',
  18900: 'event-lost-pines',
  5900: 'event-featured',
  4720: 'event-featured',
  11900: 'event-lost-pines',
  9520: 'event-lost-pines',
  /** Dec 28, 2026 list prices. 2500 stays featured-founding, so a $25 Spotlight needs its Price ID. */
  2000: 'directory-spotlight',
  4000: 'directory-banner',
  3200: 'directory-banner',
  4800: 'page-sponsor',
  5500: 'anchor',
  4400: 'anchor',
  4500: 'event-featured',
  3600: 'event-featured',
  7500: 'event-lost-pines',
};

const tierRank: Record<string, number> = { '': 0, featured: 1, spotlight: 2, charter: 3 };

export function planTier(plan: string): '' | 'featured' | 'spotlight' {
  if (plan === 'featured' || plan === 'featured-founding' || plan === 'featured-business' || plan === 'partner-page') return 'featured';
  if (plan === 'spotlight' || plan === 'spotlight-founding' || plan === 'directory-spotlight') return 'spotlight';
  return '';
}

export function nextTier(current: string, plan: string) {
  const incoming = planTier(plan);
  if (!incoming) return current;
  return (tierRank[incoming] || 0) > (tierRank[current] || 0) ? incoming : current;
}

export function listingSlugOk(slug: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80;
}

export function planFromAmount(cents: number): string {
  return amountPlan[cents] || '';
}

export type CheckoutPurchase = {
  slug: string;
  plan: string;
  tier: '' | 'featured' | 'spotlight';
  email: string;
  amount: string;
  stripeRef: string;
};

type AnyRecord = Record<string, unknown>;
const rec = (v: unknown): AnyRecord => (v && typeof v === 'object' ? (v as AnyRecord) : {});
const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

/** Paid Checkout sessions with a listing slug in client_reference_id. */
export function checkoutPurchase(event: unknown): CheckoutPurchase | null {
  const e = rec(event);
  if (str(e.type) !== 'checkout.session.completed') return null;
  const obj = rec(rec(e.data).object);
  const status = str(obj.payment_status);
  if (status !== 'paid' && status !== 'no_payment_required') return null;
  const slug = str(obj.client_reference_id).trim().toLowerCase();
  if (!listingSlugOk(slug)) return null;
  const priced = priceIdsIn(event).map((id) => planFromStripePrice(id)).find(Boolean);
  const cents = typeof obj.amount_total === 'number' ? obj.amount_total : Number(obj.amount_total);
  const plan = priced?.plan || planFromAmount(cents);
  const stripeRef = str(obj.id).slice(0, 80);
  if (!stripeRef) return null;
  const details = rec(obj.customer_details);
  const amount = Number.isFinite(cents) ? `${(cents / 100).toFixed(2)} ${str(obj.currency || 'usd').toUpperCase()}` : '';
  return {
    slug,
    plan: plan || 'paid',
    tier: priced?.tier || planTier(plan),
    email: str(details.email || obj.customer_email).trim().toLowerCase().slice(0, 200),
    amount,
    stripeRef,
  };
}

export function stripePayLink(base: string, email: string, slug: string, promo = false) {
  const absolute = /^https?:\/\//.test(base);
  const url = new URL(base, 'https://bastropia.com');
  const clean = email.trim().toLowerCase();
  if (absolute) {
    if (clean) url.searchParams.set('prefilled_email', clean);
    if (slug) url.searchParams.set('client_reference_id', slug);
    if (promo) url.searchParams.set('prefilled_promo_code', memberPromoCode);
    return url.toString();
  }
  if (slug && !url.searchParams.has('event') && url.pathname === '/upgrade') {
    url.searchParams.set('event', slug);
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

export function currentPlan(tier: string, purchases: { plan: string; status: string }[]) {
  const active = new Set(purchases.filter((row) => row.status === 'active').map((row) => row.plan));
  const order = ['featured-business', 'spotlight-founding', 'spotlight', 'featured-founding', 'featured', 'charter', 'site-banner', 'page-sponsor', 'partner-page'];
  for (const plan of order) {
    if (active.has(plan)) return plan;
  }
  if (tier === 'spotlight' || tier === 'featured' || tier === 'charter') return tier;
  return 'free';
}

export function planLabel(plan: string) {
  if (plan === 'free') return 'Free listing';
  if (plan === 'charter') return 'Charter Member';
  if (plan === 'featured') return 'Featured';
  if (plan === 'paid') return 'Paid';
  return ownerPlans.find((item) => item.id === plan)?.name || plan;
}

export function isMember(tier: string, purchases: { plan: string; status: string }[]) {
  if (tier === 'featured' || tier === 'charter') return true;
  return purchases.some((row) => row.status === 'active' && (row.plan === 'featured-business' || row.plan === 'featured' || row.plan === 'featured-founding' || row.plan === 'partner-page'));
}

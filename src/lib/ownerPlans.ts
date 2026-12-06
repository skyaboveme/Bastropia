import { directoryPayUrl, eventPayUrl, placementPayUrl } from '../data/payments.ts';

/** Featured founding buttons stop after this many recorded purchases. */
export const featuredFoundingCap = 25;

export const ownerPlans = [
  { id: 'featured', name: 'Featured', price: '$39/mo', href: directoryPayUrl.featured },
  { id: 'featured-founding', name: 'Featured founding', price: '$25/mo', href: directoryPayUrl.featuredFounding, cap: featuredFoundingCap },
  { id: 'spotlight', name: 'Spotlight', price: '$99/mo', href: directoryPayUrl.spotlight },
  { id: 'spotlight-founding', name: 'Spotlight founding', price: '$69/mo', href: directoryPayUrl.spotlightFounding },
  { id: 'site-banner', name: 'Run-of-site banner', price: '$250/mo', href: placementPayUrl['home-banner'] },
  { id: 'event-spotlight', name: 'Event Spotlight', price: '7 days · $35', href: eventPayUrl.spotlight },
  { id: 'event-featured', name: 'Event Featured', price: '14 days · $89', href: eventPayUrl.featured },
  { id: 'event-lost-pines', name: 'Event Lost Pines', price: '30 days · $189', href: eventPayUrl['lost-pines'] },
] as const;

export type OwnerPlanId = (typeof ownerPlans)[number]['id'];

const amountPlan: Record<number, OwnerPlanId> = {
  3900: 'featured',
  2500: 'featured-founding',
  9900: 'spotlight',
  6900: 'spotlight-founding',
  25000: 'site-banner',
  3500: 'event-spotlight',
  8900: 'event-featured',
  18900: 'event-lost-pines',
};

const tierRank: Record<string, number> = { '': 0, featured: 1, spotlight: 2, charter: 3 };

export function planTier(plan: string): '' | 'featured' | 'spotlight' {
  if (plan === 'featured' || plan === 'featured-founding') return 'featured';
  if (plan === 'spotlight' || plan === 'spotlight-founding') return 'spotlight';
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

export function planFromAmount(cents: number): OwnerPlanId | '' {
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
  const cents = typeof obj.amount_total === 'number' ? obj.amount_total : Number(obj.amount_total);
  const plan = planFromAmount(cents);
  const stripeRef = str(obj.id).slice(0, 80);
  if (!stripeRef) return null;
  const details = rec(obj.customer_details);
  const amount = Number.isFinite(cents) ? `${(cents / 100).toFixed(2)} ${str(obj.currency || 'usd').toUpperCase()}` : '';
  return {
    slug,
    plan: plan || 'paid',
    tier: planTier(plan),
    email: str(details.email || obj.customer_email).trim().toLowerCase().slice(0, 200),
    amount,
    stripeRef,
  };
}

export function stripePayLink(base: string, email: string, slug: string) {
  const url = new URL(base);
  const clean = email.trim().toLowerCase();
  if (clean) url.searchParams.set('prefilled_email', clean);
  url.searchParams.set('client_reference_id', slug);
  return url.toString();
}

export function currentPlan(tier: string, purchases: { plan: string; status: string }[]) {
  const active = new Set(purchases.filter((row) => row.status === 'active').map((row) => row.plan));
  const order = ['spotlight-founding', 'spotlight', 'featured-founding', 'featured', 'charter', 'site-banner'];
  for (const plan of order) {
    if (active.has(plan)) return plan;
  }
  if (tier === 'spotlight' || tier === 'featured' || tier === 'charter') return tier;
  return 'free';
}

export function planLabel(plan: string) {
  if (plan === 'free') return 'Free listing';
  if (plan === 'charter') return 'Charter Member';
  if (plan === 'paid') return 'Paid';
  return ownerPlans.find((item) => item.id === plan)?.name || plan;
}

export function showFounding(sold: number) {
  return sold < featuredFoundingCap;
}

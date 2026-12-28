/**
 * Stripe payment alerts. Verifies the Stripe-Signature header and turns a paid
 * checkout session or invoice into a plain-text desk email.
 */

/** Inbox locked by the PAYMENT_ALERT_EMAIL send_email binding. */
export const paymentAlertInbox = 'yhb21cpv@mail.grokbot.com';

/** From address on the bastropia.com routing domain so Email Routing can send it. */
export const paymentAlertFrom = { email: 'news@bastropia.com', name: 'Bastropia payments' };

/** Seconds a signed payload stays valid (Stripe's default tolerance). */
export const signatureTolerance = 300;

export const alertEvents = new Set(['checkout.session.completed', 'invoice.paid']);

/**
 * Stripe Price ids. Bastropia account (acct_1UlCRE2Mz6YTi9oq) prices are
 * first. Skyabove price ids stay so an older checkout still resolves.
 * Amounts with no price id still resolve in ownerPlans.
 * Keep these ids after the Dec 28, 2026 price change so active subscriptions
 * and older checkouts still map to the same plans. The seven new Price IDs
 * sit first so a current checkout resolves even when the amount collides
 * with an older plan.
 */
export const stripePricePlans: Record<string, { plan: string; tier: '' | 'featured' | 'spotlight' }> = {
  price_1Url9Z2Mz6YTi9oqBvfD9ruy: { plan: 'directory-spotlight', tier: 'spotlight' },
  price_1Url9l2Mz6YTi9oqoDLE0da4: { plan: 'directory-banner', tier: '' },
  price_1Url9b2Mz6YTi9oqHiwI4Qjb: { plan: 'site-banner', tier: '' },
  price_1Url9c2Mz6YTi9oq2TsEI4EO: { plan: 'page-sponsor', tier: '' },
  price_1Url9e2Mz6YTi9oqF40bykWX: { plan: 'anchor', tier: '' },
  price_1Url9g2Mz6YTi9oqo1qy6LmF: { plan: 'event-featured', tier: '' },
  price_1Url9i2Mz6YTi9oqWVHl98bo: { plan: 'event-lost-pines', tier: '' },
  price_1Ult6d2Mz6YTi9oqBIi0RATB: { plan: 'featured-business', tier: 'featured' },
  price_1Ult6i2Mz6YTi9oqEBH5Hg5U: { plan: 'directory-spotlight', tier: 'spotlight' },
  price_1Ult6o2Mz6YTi9oqDBxfnbUY: { plan: 'page-sponsor', tier: '' },
  price_1Ult6t2Mz6YTi9oqAnxXmSt7: { plan: 'site-banner', tier: '' },
  price_1Ult6z2Mz6YTi9oqjKEYzqsM: { plan: 'partner-page', tier: 'featured' },
  price_1Ult742Mz6YTi9oq2XEaXrqM: { plan: 'anchor', tier: '' },
  price_1Ult7O2Mz6YTi9oqUV2jFdtw: { plan: 'event-spotlight', tier: '' },
  price_1Ult7T2Mz6YTi9oqDF8yVTUx: { plan: 'event-featured', tier: '' },
  price_1Ult7a2Mz6YTi9oqa7uGFUHK: { plan: 'event-lost-pines', tier: '' },
  price_1UlBkJJmEhnm916TsI9JY2Ki: { plan: 'featured-business', tier: 'featured' },
  price_1UlBkMJmEhnm916TmI3paCpM: { plan: 'site-banner', tier: '' },
  price_1UlBkNJmEhnm916TJGlUiojk: { plan: 'page-sponsor', tier: '' },
  price_1UlBkOJmEhnm916T7AADHS6E: { plan: 'partner-page', tier: 'featured' },
  price_1UlBkPJmEhnm916TbPNVzTcn: { plan: 'anchor', tier: '' },
  price_1UlBzvJmEhnm916TUI1rpxOe: { plan: 'event-spotlight', tier: '' },
  price_1UlBzwJmEhnm916TXReSpKc3: { plan: 'event-featured', tier: '' },
  price_1UlBzxJmEhnm916Tr3kswW0i: { plan: 'event-lost-pines', tier: '' },
};

export function planFromStripePrice(priceId: string) {
  return stripePricePlans[priceId] || null;
}

export function priceIdsIn(event: unknown): string[] {
  const e = rec(event);
  const obj = rec(rec(e.data).object);
  const ids: string[] = [];
  const take = (value: unknown) => {
    const row = rec(value);
    const price = rec(row.price);
    const id = str(price.id || rec(row.pricing).price || rec(rec(row.pricing).price_details).price);
    if (id.startsWith('price_')) ids.push(id);
  };
  const lines = rec(obj.lines).data;
  const items = rec(obj.line_items).data;
  if (Array.isArray(lines)) lines.forEach(take);
  if (Array.isArray(items)) items.forEach(take);
  return ids;
}

export type AlertEmailMessage = {
  to: string;
  from: { email: string; name: string };
  replyTo?: string;
  subject: string;
  text: string;
};

export type AlertEmailBinding = {
  send(message: AlertEmailMessage): Promise<{ messageId?: string }>;
};

export type PaymentAlert = {
  eventId: string;
  eventType: string;
  livemode: boolean;
  businessName: string;
  website: string;
  listingUrl: string;
  phone: string;
  customerEmail: string;
  customerName: string;
  amount: string;
  placement: string;
  term: string;
  rate: string;
  reference: string;
  note: string;
};

function hex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signPayload(payload: string, secret: string, timestamp: number) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`));
  return hex(mac);
}

/** Checks the Stripe-Signature header (t=…,v1=…) against the raw body. */
export async function verifyStripeSignature(
  payload: string,
  header: string | null,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  tolerance = signatureTolerance,
) {
  if (!header || !secret) return false;
  let timestamp = 0;
  const signatures: string[] = [];
  for (const part of header.split(',')) {
    const [key, value] = part.split('=', 2).map((s) => s?.trim() ?? '');
    if (key === 't') timestamp = Number(value);
    if (key === 'v1' && value) signatures.push(value);
  }
  if (!Number.isFinite(timestamp) || timestamp <= 0 || signatures.length === 0) return false;
  if (Math.abs(nowSeconds - timestamp) > tolerance) return false;
  const expected = await signPayload(payload, secret, timestamp);
  return signatures.some((sig) => safeEqual(sig, expected));
}

type AnyRecord = Record<string, unknown>;
const rec = (v: unknown): AnyRecord => (v && typeof v === 'object' ? (v as AnyRecord) : {});
const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

function oneLine(value: unknown, max = 300) {
  return str(value).replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

export function money(cents: unknown, currency: unknown) {
  const n = typeof cents === 'number' ? cents : Number(cents);
  if (!Number.isFinite(n)) return '';
  const code = (str(currency) || 'usd').toUpperCase();
  return `${(n / 100).toFixed(2)} ${code}`;
}

function customField(fields: unknown, key: string) {
  if (!Array.isArray(fields)) return '';
  for (const field of fields) {
    const f = rec(field);
    if (f.key !== key) continue;
    return oneLine(rec(f.text).value || rec(f.numeric).value || rec(f.dropdown).value);
  }
  return '';
}

/**
 * Returns the alert for a paid event, or null for anything we should not email
 * about (unpaid sessions, first subscription invoices already covered by checkout).
 */
export function paymentAlert(event: unknown): PaymentAlert | null {
  const e = rec(event);
  const type = str(e.type);
  if (!alertEvents.has(type)) return null;
  const obj = rec(rec(e.data).object);
  const base = { eventId: oneLine(e.id, 80), eventType: type, livemode: e.livemode === true };

  if (type === 'checkout.session.completed') {
    const status = str(obj.payment_status);
    if (status !== 'paid' && status !== 'no_payment_required') return null;
    const details = rec(obj.customer_details);
    const meta = rec(obj.metadata);
    return {
      ...base,
      businessName: customField(obj.custom_fields, 'business_name'),
      website: customField(obj.custom_fields, 'website'),
      listingUrl: customField(obj.custom_fields, 'listing_url'),
      phone: oneLine(details.phone, 40),
      customerEmail: oneLine(details.email || obj.customer_email, 200),
      customerName: oneLine(details.name, 200),
      amount: money(obj.amount_total, obj.currency),
      placement: oneLine(meta.placement || meta.package, 80),
      term: oneLine(meta.term, 40),
      rate: oneLine(meta.rate, 40),
      reference: [oneLine(obj.id, 80), oneLine(obj.client_reference_id, 80), oneLine(obj.payment_link, 80), oneLine(obj.subscription, 80)].filter(Boolean).join(' · '),
      note: obj.mode === 'subscription' ? 'New subscription (first payment).' : 'One-time payment.',
    };
  }

  // invoice.paid: the first subscription invoice is already covered by checkout.session.completed.
  if (str(obj.billing_reason) === 'subscription_create') return null;
  const parent = rec(rec(obj.parent).subscription_details);
  const legacy = rec(obj.subscription_details);
  const meta = { ...rec(legacy.metadata), ...rec(parent.metadata) };
  const lines = Array.isArray(rec(obj.lines).data) ? (rec(obj.lines).data as unknown[]) : [];
  const lineMeta = rec(rec(lines[0]).metadata);
  return {
    ...base,
    businessName: oneLine(obj.customer_name, 200),
    website: '',
    listingUrl: '',
    phone: oneLine(obj.customer_phone, 40),
    customerEmail: oneLine(obj.customer_email, 200),
    customerName: oneLine(obj.customer_name, 200),
    amount: money(obj.amount_paid, obj.currency),
    placement: oneLine(meta.placement || lineMeta.placement, 80),
    term: oneLine(meta.term || lineMeta.term, 40),
    rate: oneLine(meta.rate || lineMeta.rate, 40),
    reference: [oneLine(obj.id, 80), oneLine(obj.number, 80), oneLine(parent.subscription || obj.subscription, 80)].filter(Boolean).join(' · '),
    note: `Invoice paid (${oneLine(obj.billing_reason, 40) || 'invoice'}). Business name, website and listing URL are on the original checkout.`,
  };
}

export function alertEmailMessage(alert: PaymentAlert): AlertEmailMessage {
  const who = alert.businessName || alert.customerName || alert.customerEmail || 'unknown buyer';
  const what = [alert.placement, alert.term].filter(Boolean).join(' / ') || 'payment';
  const lines = [
    `${alert.livemode ? '' : '[TEST] '}Stripe payment received on Bastropia.`,
    '',
    `Business name: ${alert.businessName || '-'}`,
    `Website: ${alert.website || '-'}`,
    `Listing URL: ${alert.listingUrl || '-'}`,
    `Phone: ${alert.phone || '-'}`,
    `Customer email: ${alert.customerEmail || '-'}`,
    `Customer name: ${alert.customerName || '-'}`,
    `Amount: ${alert.amount || '-'}`,
    `Placement: ${alert.placement || '-'}`,
    `Term: ${alert.term || '-'}`,
    `Rate: ${alert.rate || '-'}`,
    '',
    alert.note,
    `Stripe event: ${alert.eventType} ${alert.eventId}`,
    `Reference: ${alert.reference || '-'}`,
  ];
  return {
    to: paymentAlertInbox,
    from: paymentAlertFrom,
    replyTo: alert.customerEmail || undefined,
    subject: `${alert.livemode ? '' : '[TEST] '}Paid: ${what} · ${who} · ${alert.amount}`.slice(0, 180),
    text: lines.join('\n'),
  };
}

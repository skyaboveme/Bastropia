import assert from 'node:assert/strict';
import test from 'node:test';
import {
  anchorPayUrl,
  directoryBannerPayUrl,
  directoryPayUrl,
  eventPayUrl,
  featuredBusinessPayUrl,
  isStripeCheckout,
  legacyPaymentLinks,
  pageSponsorPayUrl,
  partnerPagePayUrl,
  siteBannerPayUrl,
} from '../data/payments.ts';
import { planFromStripePrice } from './stripeWebhook.ts';
import { approvalColumns, approvalSql, changedFields, cleanEdit, editHasChanges } from './ownerEdits.ts';
import {
  checkoutPurchase,
  currentPlan,
  isMember,
  memberPromoCode,
  nextTier,
  planFromAmount,
  planTier,
  stripePayLink,
} from './ownerPlans.ts';

test('checkout matches the listing slug and the payment amount', () => {
  const purchase = checkoutPurchase({
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_live_1',
        payment_status: 'paid',
        amount_total: 2500,
        currency: 'usd',
        client_reference_id: 'Zip-Lost-Pines',
        customer_details: { email: 'Kish@Example.com' },
      },
    },
  });
  assert.ok(purchase);
  assert.equal(purchase.slug, 'zip-lost-pines');
  assert.equal(purchase.plan, 'featured-founding');
  const membership = checkoutPurchase({
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_member',
        payment_status: 'paid',
        amount_total: 1995,
        currency: 'usd',
        client_reference_id: 'sample-bakery',
        line_items: { data: [{ price: { id: 'price_1UlBkJJmEhnm916TsI9JY2Ki' } }] },
      },
    },
  });
  assert.equal(membership?.plan, 'featured-business');
  assert.equal(membership?.tier, 'featured');
  const spotlight = checkoutPurchase({
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_spot',
        payment_status: 'paid',
        amount_total: 1995,
        currency: 'usd',
        client_reference_id: 'mingle-jingle',
        line_items: { data: [{ price: { id: 'price_1UlBzvJmEhnm916TUI1rpxOe' } }] },
      },
    },
  });
  assert.equal(spotlight?.plan, 'event-spotlight');
  assert.equal(planFromAmount(5900), 'event-featured');
  assert.equal(planFromAmount(11900), 'event-lost-pines');
  assert.equal(planFromAmount(4500), 'event-featured');
  assert.equal(planFromAmount(7500), 'event-lost-pines');
  assert.equal(planFromAmount(5500), 'anchor');
  assert.equal(planFromAmount(4000), 'directory-banner');
  assert.equal(planFromAmount(2500), 'featured-founding');
  assert.equal(planFromAmount(3500), 'event-spotlight');
  assert.equal(purchase.tier, 'featured');
  assert.equal(purchase.email, 'kish@example.com');
  assert.equal(checkoutPurchase({ type: 'checkout.session.completed', data: { object: { id: 'cs_2', payment_status: 'paid', amount_total: 3900 } } }), null);
  assert.equal(planFromAmount(9900), 'spotlight');
  assert.equal(planFromAmount(25000), 'site-banner');
  assert.equal(planFromAmount(3500), 'event-spotlight');
  assert.equal(planFromAmount(8900), 'event-featured');
  assert.equal(planFromAmount(18900), 'event-lost-pines');
  assert.equal(planFromAmount(3900), 'featured');
  assert.equal(planFromAmount(6900), 'spotlight-founding');
  assert.equal(planFromAmount(19900), 'partner-page');
  assert.equal(planFromAmount(49900), 'partner-page');
  assert.equal(planFromAmount(39920), 'partner-page');
  assert.equal(planTier('partner-page'), 'featured');
  assert.equal(nextTier('', 'partner-page'), 'featured');
  assert.equal(isMember('', [{ plan: 'partner-page', status: 'active' }]), true);
  assert.equal(isMember('', [{ plan: 'partner-page', status: 'canceled' }]), false);
  const partnerPurchase = checkoutPurchase({
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_partner',
        payment_status: 'paid',
        amount_total: 49900,
        currency: 'usd',
        client_reference_id: 'sample-bakery',
        line_items: { data: [{ price: { id: 'price_1UlBkOJmEhnm916T7AADHS6E' } }] },
      },
    },
  });
  assert.equal(partnerPurchase?.plan, 'partner-page');
  assert.equal(partnerPurchase?.tier, 'featured');
  const bastropiaPartner = checkoutPurchase({
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_partner_bastropia',
        payment_status: 'paid',
        amount_total: 49900,
        currency: 'usd',
        client_reference_id: 'sample-bakery',
        line_items: { data: [{ price: { id: 'price_1Ult6z2Mz6YTi9oqjKEYzqsM' } }] },
      },
    },
  });
  assert.equal(bastropiaPartner?.plan, 'partner-page');
  assert.equal(bastropiaPartner?.tier, 'featured');
  const directorySpotlight = checkoutPurchase({
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_directory_spot',
        payment_status: 'paid',
        amount_total: 9900,
        currency: 'usd',
        client_reference_id: 'sample-bakery',
        line_items: { data: [{ price: { id: 'price_1Ult6i2Mz6YTi9oqEBH5Hg5U' } }] },
      },
    },
  });
  assert.equal(directorySpotlight?.plan, 'directory-spotlight');
  assert.equal(directorySpotlight?.tier, 'spotlight');
  const newDirectorySpotlight = checkoutPurchase({
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_directory_spot_25',
        payment_status: 'paid',
        amount_total: 2500,
        currency: 'usd',
        client_reference_id: 'sample-bakery',
        line_items: { data: [{ price: { id: 'price_1Url9Z2Mz6YTi9oqBvfD9ruy' } }] },
      },
    },
  });
  assert.equal(newDirectorySpotlight?.plan, 'directory-spotlight');
  assert.equal(newDirectorySpotlight?.tier, 'spotlight');
  assert.equal(planTier('directory-spotlight'), 'spotlight');
  assert.equal(nextTier('', 'directory-spotlight'), 'spotlight');
});

test('changed-price pages do not send buyers to the old higher Stripe links', async () => {
  const { readFileSync } = await import('node:fs');
  const advertiseSource = readFileSync(new URL('../pages/advertise.astro', import.meta.url), 'utf8');
  assert.match(advertiseSource, /directoryBannerPayUrl/);
  assert.match(advertiseSource, /directoryPayUrl\.spotlight/);
  const pages = [
    '../pages/advertise.astro',
    '../pages/upgrade.astro',
    '../pages/directory.astro',
    '../pages/directory/confirmed.astro',
    '../pages/owner/index.astro',
    '../pages/claim.astro',
  ];
  const stale = legacyPaymentLinks.map((item) => item.url).filter(Boolean);
  for (const page of pages) {
    const source = readFileSync(new URL(page, import.meta.url), 'utf8');
    for (const url of stale) {
      assert.equal(source.includes(url), false, `${page} still links ${url}`);
    }
  }
});

test('checkout links and price ids are the Bastropia account', () => {
  assert.equal(featuredBusinessPayUrl, 'https://buy.stripe.com/4gMbIU4rw6OP8i92tU7kc00');
  assert.equal(partnerPagePayUrl, 'https://buy.stripe.com/fZudR29LQ5KL6a11pQ7kc04');
  assert.equal(eventPayUrl.spotlight, 'https://buy.stripe.com/14AcMY1fkb551TLb0q7kc06');
  assert.equal(directoryPayUrl.spotlight, 'https://buy.stripe.com/dRm3coaPU4GH8i95G67kc09');
  assert.equal(directoryBannerPayUrl, 'https://buy.stripe.com/fZu7sE4rwfllfKB6Ka7kc0a');
  assert.equal(siteBannerPayUrl, 'https://buy.stripe.com/28E5kw2jo6OPfKB0lM7kc0b');
  assert.equal(pageSponsorPayUrl, 'https://buy.stripe.com/00weV68HMehhdCtgkK7kc0c');
  assert.equal(anchorPayUrl, 'https://buy.stripe.com/7sYeV62jo5KL8i96Ka7kc0d');
  assert.equal(eventPayUrl.featured, 'https://buy.stripe.com/4gM6oAgaeb55gOFd8y7kc0e');
  assert.equal(eventPayUrl['lost-pines'], 'https://buy.stripe.com/eVq28k8HM2yz9mdd8y7kc0f');
  assert.equal(isStripeCheckout(featuredBusinessPayUrl), true);
  assert.equal(isStripeCheckout(partnerPagePayUrl), true);
  assert.equal(isStripeCheckout(eventPayUrl.spotlight), true);
  assert.equal(isStripeCheckout(directoryPayUrl.spotlight), true);
  assert.equal(isStripeCheckout(directoryBannerPayUrl), true);
  assert.equal(isStripeCheckout(pageSponsorPayUrl), true);
  assert.equal(isStripeCheckout(siteBannerPayUrl), true);
  assert.equal(isStripeCheckout(anchorPayUrl), true);
  assert.equal(isStripeCheckout(eventPayUrl.featured), true);
  assert.equal(isStripeCheckout(eventPayUrl['lost-pines']), true);
  assert.equal(legacyPaymentLinks.find((item) => item.product === 'Directory tile Spotlight')?.url, 'https://buy.stripe.com/8x214g5vA0qraqhd8y7kc01');
  assert.equal(legacyPaymentLinks.find((item) => item.product === 'Page Sponsors')?.url, 'https://buy.stripe.com/6oU8wI5vA2yzfKB5G67kc02');
  assert.equal(legacyPaymentLinks.find((item) => item.product === 'Run of Site banner')?.url, 'https://buy.stripe.com/00wbIUbTY7ST2XPecC7kc03');
  assert.equal(legacyPaymentLinks.find((item) => item.product === 'Anchor mention')?.url, 'https://buy.stripe.com/5kQ00ce26c99eGx8Si7kc05');
  assert.equal(legacyPaymentLinks.find((item) => item.product === 'Event Featured')?.url, 'https://buy.stripe.com/fZueV60bgb5541T2tU7kc07');
  assert.equal(legacyPaymentLinks.find((item) => item.product === 'Lost Pines')?.url, 'https://buy.stripe.com/eVq8wIaPUb556a12tU7kc08');
  assert.equal(directoryPayUrl.featured, featuredBusinessPayUrl);
  assert.equal(directoryPayUrl.partner, partnerPagePayUrl);
  assert.deepEqual(planFromStripePrice('price_1Url9Z2Mz6YTi9oqBvfD9ruy'), { plan: 'directory-spotlight', tier: 'spotlight' });
  assert.deepEqual(planFromStripePrice('price_1Url9l2Mz6YTi9oqoDLE0da4'), { plan: 'directory-banner', tier: '' });
  assert.deepEqual(planFromStripePrice('price_1Url9b2Mz6YTi9oqHiwI4Qjb'), { plan: 'site-banner', tier: '' });
  assert.deepEqual(planFromStripePrice('price_1Url9c2Mz6YTi9oq2TsEI4EO'), { plan: 'page-sponsor', tier: '' });
  assert.deepEqual(planFromStripePrice('price_1Url9e2Mz6YTi9oqF40bykWX'), { plan: 'anchor', tier: '' });
  assert.deepEqual(planFromStripePrice('price_1Url9g2Mz6YTi9oqo1qy6LmF'), { plan: 'event-featured', tier: '' });
  assert.deepEqual(planFromStripePrice('price_1Url9i2Mz6YTi9oqWVHl98bo'), { plan: 'event-lost-pines', tier: '' });
  assert.deepEqual(planFromStripePrice('price_1Ult6d2Mz6YTi9oqBIi0RATB'), { plan: 'featured-business', tier: 'featured' });
  assert.deepEqual(planFromStripePrice('price_1Ult6i2Mz6YTi9oqEBH5Hg5U'), { plan: 'directory-spotlight', tier: 'spotlight' });
  assert.deepEqual(planFromStripePrice('price_1Ult6o2Mz6YTi9oqDBxfnbUY'), { plan: 'page-sponsor', tier: '' });
  assert.deepEqual(planFromStripePrice('price_1Ult6t2Mz6YTi9oqAnxXmSt7'), { plan: 'site-banner', tier: '' });
  assert.deepEqual(planFromStripePrice('price_1Ult6z2Mz6YTi9oqjKEYzqsM'), { plan: 'partner-page', tier: 'featured' });
  assert.deepEqual(planFromStripePrice('price_1Ult742Mz6YTi9oq2XEaXrqM'), { plan: 'anchor', tier: '' });
  assert.deepEqual(planFromStripePrice('price_1Ult7O2Mz6YTi9oqUV2jFdtw'), { plan: 'event-spotlight', tier: '' });
  assert.deepEqual(planFromStripePrice('price_1Ult7T2Mz6YTi9oqDF8yVTUx'), { plan: 'event-featured', tier: '' });
  assert.deepEqual(planFromStripePrice('price_1Ult7a2Mz6YTi9oqa7uGFUHK'), { plan: 'event-lost-pines', tier: '' });
  assert.equal(planFromStripePrice('price_1UlBkOJmEhnm916T7AADHS6E')?.plan, 'partner-page');
});

test('payment links carry the owner email and the listing slug', () => {
  const href = stripePayLink('https://buy.stripe.com/5kQ7sM4ru6oe76E0tw2B201', 'Owner@Example.com', 'sample-bakery');
  const url = new URL(href);
  assert.equal(url.searchParams.get('prefilled_email'), 'owner@example.com');
  assert.equal(url.searchParams.get('client_reference_id'), 'sample-bakery');
  const memberHref = stripePayLink('https://buy.stripe.com/3cI14o0be8wm3Us4JM2B20g', 'owner@example.com', 'sample-bakery', true);
  assert.equal(new URL(memberHref).searchParams.get('prefilled_promo_code'), memberPromoCode);
  assert.equal(stripePayLink('/advertise?placement=front-banner#ad-form', 'owner@example.com', 'sample-bakery', true), '/advertise?placement=front-banner#ad-form');
  assert.equal(stripePayLink('/upgrade?tier=featured', 'owner@example.com', 'mingle-jingle'), '/upgrade?tier=featured&event=mingle-jingle');
  assert.equal(nextTier('featured', 'spotlight'), 'spotlight');
  assert.equal(nextTier('spotlight', 'featured'), 'spotlight');
  assert.equal(nextTier('charter', 'featured'), 'charter');
  assert.equal(currentPlan('featured', []), 'featured');
  assert.equal(currentPlan('', [{ plan: 'featured-founding', status: 'active' }]), 'featured-founding');
});

test('an edit is a diff and does not publish itself', () => {
  const next = cleanEdit({
    hours: 'Mon–Fri 9–5',
    phone: '512-555-0100',
    address: '1 Main',
    details: 'Hello',
    website: 'javascript:alert(1)',
    photo_url: 'https://example.com/photo.jpg',
  });
  assert.equal(next.website, '');
  assert.equal(next.photo_url, 'https://example.com/photo.jpg');
  const diff = changedFields({ hours: 'Mon–Fri 9–5', phone: '', address: '', details: '', website: '', photo_url: '' }, next);
  assert.equal(diff.hours, undefined);
  assert.equal(editHasChanges(diff), true);
  const sql = approvalSql(diff);
  assert.match(sql, /^UPDATE businesses SET /);
  assert.equal(sql.includes('email'), false);
  assert.equal(approvalColumns(diff).some((column) => column.column === 'banner_url'), true);
  assert.equal(approvalSql({}), '');
});

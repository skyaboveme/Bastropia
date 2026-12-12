import assert from 'node:assert/strict';
import test from 'node:test';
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
});

test('payment links carry the owner email and the listing slug', () => {
  const href = stripePayLink('https://buy.stripe.com/5kQ7sM4ru6oe76E0tw2B201', 'Owner@Example.com', 'sample-bakery');
  const url = new URL(href);
  assert.equal(url.searchParams.get('prefilled_email'), 'owner@example.com');
  assert.equal(url.searchParams.get('client_reference_id'), 'sample-bakery');
  const memberHref = stripePayLink('https://buy.stripe.com/3cI14o0be8wm3Us4JM2B20g', 'owner@example.com', 'sample-bakery', true);
  assert.equal(new URL(memberHref).searchParams.get('prefilled_promo_code'), memberPromoCode);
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

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  alertEmailMessage,
  paymentAlert,
  paymentAlertInbox,
  signPayload,
  verifyStripeSignature,
} from '../src/lib/stripeWebhook.ts';

const secret = 'whsec_test_only_not_real';

const checkoutEvent = {
  id: 'evt_test_1',
  type: 'checkout.session.completed',
  livemode: false,
  data: {
    object: {
      id: 'cs_test_1',
      mode: 'subscription',
      payment_status: 'paid',
      amount_total: 2500,
      currency: 'usd',
      payment_link: 'plink_test',
      subscription: 'sub_test',
      metadata: { site: 'bastropia.com', placement: 'directory-featured', term: 'monthly', rate: 'founding-first-50' },
      customer_details: { email: 'owner@example.com', name: 'Pat Owner', phone: '+15125550100' },
      custom_fields: [
        { key: 'business_name', type: 'text', text: { value: 'Pat’s Tacos' } },
        { key: 'website', type: 'text', text: { value: 'https://pats.example' } },
        { key: 'listing_url', type: 'text', text: { value: 'https://bastropia.com/pats-tacos' } },
      ],
    },
  },
};

test('valid signature passes, tampered or stale fails', async () => {
  const payload = JSON.stringify(checkoutEvent);
  const t = 1_800_000_000;
  const sig = await signPayload(payload, secret, t);
  assert.equal(await verifyStripeSignature(payload, `t=${t},v1=${sig}`, secret, t + 10), true);
  assert.equal(await verifyStripeSignature(payload + ' ', `t=${t},v1=${sig}`, secret, t + 10), false);
  assert.equal(await verifyStripeSignature(payload, `t=${t},v1=${sig}`, 'whsec_other', t + 10), false);
  assert.equal(await verifyStripeSignature(payload, `t=${t},v1=${sig}`, secret, t + 1000), false);
  assert.equal(await verifyStripeSignature(payload, null, secret, t), false);
});

test('a paid checkout with a listing slug names that slug', () => {
  const withSlug = structuredClone(checkoutEvent);
  withSlug.data.object.client_reference_id = 'sample-bakery';
  const alert = paymentAlert(withSlug);
  assert.match(alert?.reference || '', /sample-bakery/);
});

test('checkout session becomes a full alert', () => {
  const alert = paymentAlert(checkoutEvent);
  assert.ok(alert);
  assert.equal(alert.businessName, 'Pat’s Tacos');
  assert.equal(alert.listingUrl, 'https://bastropia.com/pats-tacos');
  assert.equal(alert.amount, '25.00 USD');
  assert.equal(alert.placement, 'directory-featured');
  const mail = alertEmailMessage(alert);
  assert.equal(mail.to, paymentAlertInbox);
  assert.match(mail.subject, /^\[TEST\] Paid: directory-featured \/ monthly/);
  assert.match(mail.text, /Customer email: owner@example.com/);
  assert.match(mail.text, /Phone: \+15125550100/);
});

test('unpaid sessions and first subscription invoices are skipped', () => {
  const unpaid = structuredClone(checkoutEvent);
  unpaid.data.object.payment_status = 'unpaid';
  assert.equal(paymentAlert(unpaid), null);
  assert.equal(paymentAlert({ type: 'invoice.paid', data: { object: { billing_reason: 'subscription_create' } } }), null);
  assert.equal(paymentAlert({ type: 'customer.created', data: { object: {} } }), null);
});

test('renewal invoice alert carries subscription metadata', () => {
  const alert = paymentAlert({
    id: 'evt_2',
    type: 'invoice.paid',
    livemode: true,
    data: {
      object: {
        id: 'in_1',
        billing_reason: 'subscription_cycle',
        amount_paid: 3900,
        currency: 'usd',
        customer_email: 'owner@example.com',
        customer_name: 'Pat’s Tacos',
        parent: { subscription_details: { subscription: 'sub_1', metadata: { placement: 'directory-featured', term: 'monthly' } } },
      },
    },
  });
  assert.ok(alert);
  assert.equal(alert.amount, '39.00 USD');
  assert.equal(alert.placement, 'directory-featured');
  assert.doesNotMatch(alertEmailMessage(alert).subject, /TEST/);
});

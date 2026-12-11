import assert from 'node:assert/strict';
import test from 'node:test';
import { claimSubmitConversion, claimVerifiedConversion, deskConversion, newsletterConversion, purchaseConversion } from './conversions.ts';

test('a newsletter error, a bare thanks, and a honeypot thanks do not convert', () => {
  assert.equal(newsletterConversion({ error: 'email', id: '', kind: 'newsletter', list: '' }), null);
  assert.equal(newsletterConversion({ error: '', id: '', kind: '', list: 'daily' }), null);
  assert.equal(newsletterConversion({ error: '', id: 'BAS-AAAA1111', kind: 'newsletter', list: '' }), null);
});

test('a real newsletter signup is a Lead, once per session', () => {
  const hit = newsletterConversion({ error: '', id: '', kind: 'newsletter', list: 'weekly' });
  assert.equal(hit?.event, 'newsletter_signup');
  assert.equal(hit?.meta, 'Lead');
  assert.equal(hit?.id, 'newsletter_signup');
  assert.deepEqual(hit?.ga, { method: 'site_form', list: 'weekly' });
  assert.deepEqual(hit?.fb, { content_name: 'newsletter' });
});

test('a claim converts only when the receipt is found, and the listing id stays off', () => {
  assert.equal(claimSubmitConversion({ id: '', found: false, source: 'facebook' }), null);
  assert.equal(claimSubmitConversion({ id: 'claim-1', found: false, source: 'facebook' }), null);
  const hit = claimSubmitConversion({ id: 'claim-1', found: true, source: 'facebook' });
  assert.equal(hit?.event, 'claim_submit');
  assert.equal(hit?.meta, 'CompleteRegistration');
  assert.deepEqual(hit?.ga, { source: 'facebook' });
  assert.equal(JSON.stringify(hit).includes('listing'), false);
  assert.equal(claimSubmitConversion({ id: 'claim-1', found: true, source: '<script>' })?.ga.source, undefined);
});

test('a verified claim is SubmitApplication', () => {
  const hit = claimVerifiedConversion();
  assert.equal(hit.event, 'claim_verified');
  assert.equal(hit.meta, 'SubmitApplication');
});

test('desk events follow the kind, and a tip or a mismatched record does not', () => {
  assert.equal(deskConversion({ id: 'BAS-ABCD1234', kind: 'tip', record: null }), null);
  assert.equal(deskConversion({ id: 'nope', kind: 'event', record: null }), null);
  assert.equal(deskConversion({ id: 'BAS-ABCD1234', kind: 'event', record: { type: 'tip', fields: {} } }), null);
  const event = deskConversion({ id: 'BAS-ABCD1234', kind: 'event', record: { type: 'event', fields: {} } });
  assert.equal(event?.event, 'event_submit');
  assert.equal(event?.meta, 'SubmitApplication');
  assert.deepEqual(event?.ga, { item: 'event' });
  const upgrade = deskConversion({ id: 'BAS-ABCD1234', kind: 'upgrade', record: { type: 'upgrade', fields: { tier: 'featured' } } });
  assert.equal(upgrade?.event, 'upgrade_request');
  assert.equal(upgrade?.ga.plan, 'event-featured');
  const ad = deskConversion({ id: 'BAS-ABCD1234', kind: 'ad', record: { type: 'ad', fields: { placement: 'home-banner' } } });
  assert.equal(ad?.event, 'ad_request');
  assert.equal(ad?.ga.plan, 'site-banner');
});

test('a purchase uses the list price when the plan is known, and skips a bad session', () => {
  assert.equal(purchaseConversion({ plan: 'featured-business', sessionId: 'not-a-session' }), null);
  const hit = purchaseConversion({ plan: 'featured-business', sessionId: 'cs_test_abc12345' });
  assert.equal(hit?.event, 'purchase');
  assert.equal(hit?.meta, 'Purchase');
  assert.equal(hit?.id, 'cs_test_abc12345');
  assert.equal(hit?.ga.value, 19.95);
  assert.equal(hit?.ga.currency, 'USD');
  assert.deepEqual(hit?.ga.items, [{ item_id: 'featured-business', item_name: 'Bastropia Featured Business' }]);
  const unknown = purchaseConversion({ plan: 'run-of-site', sessionId: 'cs_live_abc12345' });
  assert.equal(unknown?.ga.value, undefined);
  assert.equal(unknown?.ga.currency, 'USD');
  assert.equal(unknown?.ga.transaction_id, 'cs_live_abc12345');
});

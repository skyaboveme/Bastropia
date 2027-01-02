import assert from 'node:assert/strict';
import test from 'node:test';
import { featuredBusinessPayUrl } from '../data/payments.ts';
import { newsletterDailyTagId, newsletterWeeklyTagId } from '../data/site.ts';
import { parseClaimSubmission } from './directoryClaim.ts';
import { subscribeNewsletter } from './newsletterSubscribe.ts';
import { isMember } from './ownerPlans.ts';
import {
  FEATURED_COMP_APPROVAL,
  FEATURED_COMP_MONTHS,
  featuredCompOfferCopy,
  featuredCompReminderMessage,
  featuredCompUntil,
  grantFeaturedCompIfQualified,
  expireFeaturedCompListings,
  dueFeaturedCompReminders,
  listingHasPaidFeatured,
  newsletterEmailSubscribed,
  complimentaryFeaturedActive,
} from './featuredCompOffer.ts';

const START = '2026-12-20T18:00:00.000Z';

type Row = Record<string, string | number>;

function memoryDb(seed: { businesses?: Row[]; purchases?: Row[] }) {
  const businesses = (seed.businesses || []).map((row) => ({ ...row }));
  const purchases = (seed.purchases || []).map((row) => ({ ...row }));
  const calls: { sql: string; values: unknown[] }[] = [];
  const db = {
    prepare(sql: string) {
      let values: unknown[] = [];
      const api = {
        bind(...next: unknown[]) {
          values = next;
          return api;
        },
        async first<T>() {
          calls.push({ sql, values });
          if (/FROM businesses/i.test(sql) && /WHERE id = \?/i.test(sql)) {
            return (businesses.find((row) => row.id === values[0]) || null) as T;
          }
          if (/FROM businesses/i.test(sql) && /owner_email/i.test(sql)) {
            const email = String(values[0] || '').toLowerCase();
            return (businesses.find((row) => String(row.owner_email || '').toLowerCase() === email) || null) as T;
          }
          return null as T;
        },
        async all<T>() {
          calls.push({ sql, values });
          if (/FROM listing_purchases/i.test(sql)) {
            const slug = String(values[0] || '');
            return { results: purchases.filter((row) => row.slug === slug) as T[] };
          }
          if (/FROM businesses/i.test(sql) && /featured_comp_until <=/i.test(sql)) {
            const now = String(values[0] || '');
            return { results: businesses.filter((row) => String(row.featured_comp_until || '') && String(row.featured_comp_until) <= now) as T[] };
          }
          if (/FROM businesses/i.test(sql) && /featured_comp_until/i.test(sql)) {
            const now = String(values[0] || '');
            return { results: businesses.filter((row) => String(row.featured_comp_until || '') && String(row.featured_comp_until) > now) as T[] };
          }
          if (/FROM businesses/i.test(sql) && /owner_email/i.test(sql)) {
            const email = String(values[0] || '').toLowerCase();
            return { results: businesses.filter((row) => String(row.owner_email || '').toLowerCase() === email) as T[] };
          }
          return { results: [] as T[] };
        },
        async run() {
          calls.push({ sql, values });
          if (/UPDATE businesses SET/i.test(sql) && /featured_comp_started_at/i.test(sql)) {
            const id = String(values[values.length - 1]);
            const row = businesses.find((item) => item.id === id);
            if (row) {
              row.tier = String(values[0] || 'featured');
              row.featured_comp_started_at = String(values[1]);
              row.featured_comp_until = String(values[2]);
              row.featured_comp_used = 1;
            }
          }
          if (/UPDATE businesses SET tier = \?/i.test(sql)) {
            const row = businesses.find((item) => item.id === values[1]);
            if (row) row.tier = String(values[0]);
          }
          if (/featured_comp_until = ''/i.test(sql)) {
            const row = businesses.find((item) => item.id === values[values.length - 1] || item.id === values[0]);
            if (row && /tier = ''/.test(sql)) row.tier = '';
            if (row) row.featured_comp_until = '';
          }
          if (/featured_comp_reminder_at/i.test(sql)) {
            const row = businesses.find((item) => item.id === values[1]);
            if (row) row.featured_comp_reminder_at = String(values[0]);
          }
          return {};
        },
      };
      return api;
    },
  };
  return { db, businesses, purchases, calls };
}

function kitMock(options: { subscribed?: boolean; email?: string }) {
  const email = options.email || 'offer-test@example.test';
  const calls: string[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    calls.push(`${init?.method || 'GET'} ${url}`);
    if (url.includes('/v4/subscribers/77/tags')) {
      const tags = options.subscribed
        ? [{ id: newsletterDailyTagId }, { id: newsletterWeeklyTagId }]
        : [{ id: 26640464 }];
      return new Response(JSON.stringify({ tags }), { status: 200 });
    }
    if (url.includes('/v4/subscribers') && (init?.method || 'GET') === 'GET') {
      if (!options.subscribed) return new Response(JSON.stringify({ subscribers: [] }), { status: 200 });
      return new Response(
        JSON.stringify({
          subscribers: [{ id: 77, email_address: email, state: 'active' }],
        }),
        { status: 200 },
      );
    }
    if (url.endsWith('/v4/subscribers') && init?.method === 'POST') {
      return new Response(JSON.stringify({ subscriber: { id: 77, state: 'active' } }), { status: 201 });
    }
    return new Response('{}', { status: 201 });
  };
  return { fetchImpl, calls };
}

test('offer copy matches the directory wording exactly', () => {
  assert.equal(featuredCompOfferCopy.heading, 'Get your business featured free for 3 months');
  assert.equal(
    featuredCompOfferCopy.lede,
    "Claim your Bastropia directory listing and subscribe to the Bastropia newsletter, and we'll feature your business in the Bastrop County directory free for 3 months.",
  );
  assert.deepEqual(featuredCompOfferCopy.qualify, [
    'Claim your business listing on Bastropia.',
    'Subscribe to the Bastropia newsletter.',
  ]);
  assert.equal(
    featuredCompOfferCopy.terms,
    "The free 3 months includes your featured directory listing. One offer per business. When the 3 months end, you can keep your featured listing for $19.95 a month, or your listing goes back to a free listing. You won't be charged unless you choose to continue.",
  );
});

test('the three-month end date is three calendar months after the start', () => {
  assert.equal(FEATURED_COMP_MONTHS, 3);
  assert.equal(featuredCompUntil(START), '2027-03-20T18:00:00.000Z');
});

test('a pending claim does not qualify even with a newsletter subscription', async () => {
  const { db, businesses } = memoryDb({
    businesses: [
      {
        id: 'biz-offer-test',
        slug: 'offer-test-shop',
        name: 'Offer Test Shop',
        owner_email: 'offer-test@example.test',
        claim_status: 'pending',
        claimed: 0,
        tier: '',
        featured_comp_used: 0,
        featured_comp_started_at: '',
        featured_comp_until: '',
      },
    ],
  });
  const kit = kitMock({ subscribed: true });
  const result = await grantFeaturedCompIfQualified(db, 'biz-offer-test', {
    now: START,
    kitKey: 'test-kit-key',
    fetchImpl: kit.fetchImpl,
  });
  assert.equal(result.granted, false);
  assert.equal(result.reason, 'unverified');
  assert.equal(businesses[0].tier, '');
});

test('a verified claim without a newsletter subscription does not qualify', async () => {
  const { db, businesses } = memoryDb({
    businesses: [
      {
        id: 'biz-offer-test',
        slug: 'offer-test-shop',
        owner_email: 'offer-test@example.test',
        claim_status: 'verified',
        claimed: 1,
        tier: '',
        featured_comp_used: 0,
        featured_comp_started_at: '',
        featured_comp_until: '',
      },
    ],
  });
  const kit = kitMock({ subscribed: false });
  const result = await grantFeaturedCompIfQualified(db, 'biz-offer-test', {
    now: START,
    kitKey: 'test-kit-key',
    fetchImpl: kit.fetchImpl,
  });
  assert.equal(result.granted, false);
  assert.equal(result.reason, 'newsletter');
  assert.equal(businesses[0].tier, '');
});

test('verified claim plus newsletter subscription starts featured placement only', async () => {
  const { db, businesses } = memoryDb({
    businesses: [
      {
        id: 'biz-offer-test',
        slug: 'offer-test-shop',
        owner_email: 'offer-test@example.test',
        claim_status: 'verified',
        claimed: 1,
        tier: '',
        featured_comp_used: 0,
        featured_comp_started_at: '',
        featured_comp_until: '',
      },
    ],
  });
  const kit = kitMock({ subscribed: true });
  const result = await grantFeaturedCompIfQualified(db, 'biz-offer-test', {
    now: START,
    kitKey: 'test-kit-key',
    fetchImpl: kit.fetchImpl,
  });
  assert.equal(result.granted, true);
  assert.equal(businesses[0].tier, 'featured');
  assert.equal(businesses[0].featured_comp_started_at, START);
  assert.equal(businesses[0].featured_comp_until, '2027-03-20T18:00:00.000Z');
  assert.equal(complimentaryFeaturedActive(businesses[0], START), true);
  assert.equal(isMember('featured', [], true), false);
  assert.equal(isMember('featured', [], false), true);
});

test('one offer per business refuses a second complimentary period', async () => {
  const { db, businesses } = memoryDb({
    businesses: [
      {
        id: 'biz-offer-test',
        slug: 'offer-test-shop',
        owner_email: 'offer-test@example.test',
        claim_status: 'verified',
        claimed: 1,
        tier: '',
        featured_comp_used: 1,
        featured_comp_started_at: '2026-01-01T00:00:00.000Z',
        featured_comp_until: '',
      },
    ],
  });
  const kit = kitMock({ subscribed: true });
  const result = await grantFeaturedCompIfQualified(db, 'biz-offer-test', {
    now: START,
    kitKey: 'test-kit-key',
    fetchImpl: kit.fetchImpl,
  });
  assert.equal(result.granted, false);
  assert.equal(result.reason, 'used');
  assert.equal(businesses[0].tier, '');
});

test('expiry returns a complimentary listing to free with no charge', async () => {
  const { db, businesses } = memoryDb({
    businesses: [
      {
        id: 'biz-offer-test',
        slug: 'offer-test-shop',
        owner_email: 'offer-test@example.test',
        claim_status: 'verified',
        claimed: 1,
        tier: 'featured',
        featured_comp_used: 1,
        featured_comp_started_at: START,
        featured_comp_until: '2027-03-20T18:00:00.000Z',
      },
    ],
  });
  const before = await expireFeaturedCompListings(db, '2027-03-20T17:59:59.000Z');
  assert.equal(before.expired, 0);
  assert.equal(businesses[0].tier, 'featured');
  const after = await expireFeaturedCompListings(db, '2027-03-20T18:00:00.000Z');
  assert.equal(after.expired, 1);
  assert.equal(after.charged, 0);
  assert.equal(businesses[0].tier, '');
});

test('expiry does not downgrade a listing that paid for Featured Business', async () => {
  const { db, businesses } = memoryDb({
    businesses: [
      {
        id: 'biz-paid',
        slug: 'paid-featured-shop',
        owner_email: 'paid@example.test',
        claim_status: 'verified',
        claimed: 1,
        tier: 'featured',
        featured_comp_used: 1,
        featured_comp_started_at: START,
        featured_comp_until: '2027-03-20T18:00:00.000Z',
      },
    ],
    purchases: [{ slug: 'paid-featured-shop', plan: 'featured-business', status: 'active' }],
  });
  assert.equal(listingHasPaidFeatured([{ plan: 'featured-business', status: 'active' }]), true);
  const after = await expireFeaturedCompListings(db, '2027-03-21T00:00:00.000Z');
  assert.equal(after.expired, 1);
  assert.equal(after.keptPaid, 1);
  assert.equal(businesses[0].tier, 'featured');
});

test('a directory-claimed Kit tag is not a newsletter subscription', async () => {
  const kit = kitMock({ subscribed: false });
  const subscribed = await newsletterEmailSubscribed('offer-test@example.test', 'test-kit-key', kit.fetchImpl);
  assert.equal(subscribed, false);
});

test('a separately subscribed email with Daily or Weekly tags counts as subscribed', async () => {
  const kit = kitMock({ subscribed: true });
  const subscribed = await newsletterEmailSubscribed('offer-test@example.test', 'test-kit-key', kit.fetchImpl);
  assert.equal(subscribed, true);
});

test('the claim form can opt into the newsletter without requiring Facebook', () => {
  const parsed = parseClaimSubmission({
    listing_id: 'biz-offer-test',
    owner_name: 'Test Owner',
    owner_email: 'offer-test@example.test',
    owner_phone: '512-555-0199',
    represent: 'yes',
    newsletter: 'yes',
    'cf-turnstile-response': 'token',
  });
  assert.equal(parsed.ok, true);
  if (!parsed.ok || parsed.honeypot) return;
  assert.equal(parsed.newsletter, true);
  const noNews = parseClaimSubmission({
    listing_id: 'biz-offer-test',
    owner_name: 'Test Owner',
    owner_email: 'offer-test@example.test',
    represent: 'yes',
    'cf-turnstile-response': 'token',
  });
  assert.equal(noNews.ok, true);
  if (!noNews.ok || noNews.honeypot) return;
  assert.equal(noNews.newsletter, false);
});

test('the approval invitation is exact and Facebook is not a qualification condition', () => {
  assert.equal(
    FEATURED_COMP_APPROVAL,
    "Your listing is claimed and featured. If you'd like to see Bastrop County news as it comes out, you can follow Bastropia on Facebook: https://www.facebook.com/bastropia",
  );
  assert.match(FEATURED_COMP_APPROVAL, /If you'd like/);
  assert.equal(featuredCompOfferCopy.qualify.some((line) => /facebook/i.test(line)), false);
});

test('the two-week reminder includes listing stats and the $19.95 checkout, and is not sent by the builder', () => {
  const message = featuredCompReminderMessage({
    name: 'Offer Test Shop',
    email: 'offer-test@example.test',
    slug: 'offer-test-shop',
    until: '2027-03-20T18:00:00.000Z',
    views: 12,
    websiteClicks: 3,
    phoneTaps: 2,
    directionsTaps: 1,
  });
  assert.equal(message.to, 'offer-test@example.test');
  assert.match(message.subject, /featured/i);
  assert.match(message.text, /12/);
  assert.match(message.text, /\$19\.95/);
  assert.match(message.text, new RegExp(featuredBusinessPayUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(message.text.includes('BASTROPIAMEMBER'), false);
});

test('reminders due about two weeks before the end are collected and not sent', async () => {
  const { db } = memoryDb({
    businesses: [
      {
        id: 'biz-offer-test',
        slug: 'offer-test-shop',
        name: 'Offer Test Shop',
        owner_email: 'offer-test@example.test',
        claim_status: 'verified',
        claimed: 1,
        tier: 'featured',
        featured_comp_used: 1,
        featured_comp_started_at: START,
        featured_comp_until: '2027-03-20T18:00:00.000Z',
        featured_comp_reminder_at: '',
      },
    ],
  });
  const early = await dueFeaturedCompReminders(db, '2027-03-01T18:00:00.000Z');
  assert.equal(early.length, 0);
  const due = await dueFeaturedCompReminders(db, '2027-03-06T18:00:00.000Z');
  assert.equal(due.length, 1);
  assert.equal(due[0].id, 'biz-offer-test');
});

test('end to end: claim, mocked newsletter subscribe, verify, featured only, expiry, approval text', async () => {
  const email = 'offer-test@example.test';
  const parsed = parseClaimSubmission({
    listing_id: 'biz-offer-test',
    owner_name: 'Test Owner',
    owner_email: email,
    represent: 'yes',
    newsletter: 'yes',
    'cf-turnstile-response': 'token',
  });
  assert.equal(parsed.ok, true);
  if (!parsed.ok || parsed.honeypot) return;
  assert.equal(parsed.newsletter, true);

  const kit = kitMock({ subscribed: true, email });
  const subscribed = await subscribeNewsletter(
    { email, tagIds: [newsletterDailyTagId, newsletterWeeklyTagId], referrer: 'https://bastropia.com/directory/claim' },
    'test-kit-key',
    kit.fetchImpl,
  );
  assert.equal(subscribed.ok, true);
  assert.equal(kit.calls.some((call) => call.includes('api.kit.com')), true);

  const { db, businesses } = memoryDb({
    businesses: [
      {
        id: 'biz-offer-test',
        slug: 'offer-test-shop',
        name: 'Offer Test Shop',
        owner_email: email,
        claim_status: 'verified',
        claimed: 1,
        tier: '',
        featured_comp_used: 0,
        featured_comp_started_at: '',
        featured_comp_until: '',
      },
    ],
  });
  const granted = await grantFeaturedCompIfQualified(db, 'biz-offer-test', {
    now: START,
    kitKey: 'test-kit-key',
    fetchImpl: kit.fetchImpl,
  });
  assert.equal(granted.granted, true);
  assert.equal(granted.approval, FEATURED_COMP_APPROVAL);
  assert.equal(businesses[0].tier, 'featured');
  assert.equal(businesses[0].featured_comp_until, featuredCompUntil(START));
  assert.equal(isMember(String(businesses[0].tier), [], complimentaryFeaturedActive(businesses[0], START)), false);

  const expired = await expireFeaturedCompListings(db, featuredCompUntil(START));
  assert.equal(expired.charged, 0);
  assert.equal(businesses[0].tier, '');
});

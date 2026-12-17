import assert from 'node:assert/strict';
import test from 'node:test';
import type { CollectionEntry } from 'astro:content';
import { hasOwnDescription, listingIndexable } from './listingIndex.ts';
import { isPastListing } from './eventCrawl.ts';
import { capLastmod, eventLastmod } from './crawlSitemap.ts';
import { highLowPhrase } from './weather.ts';

test('a generated maps row is noindex; claimed, featured, partner, and described rows stay indexable', () => {
  assert.equal(hasOwnDescription('An antique store in Bastrop.'), false);
  assert.equal(hasOwnDescription('Restaurant · 901 Main St, Bastrop, TX · (512) 555-0100'), false);
  assert.equal(hasOwnDescription('Martial Arts · 1500 Chestnut St. Bastrop, TX 78602 · (512) 555-0100 · Jiu Jitsu classes'), false);
  assert.equal(listingIndexable({ description: 'An antique store in Bastrop.' }), false);
  assert.equal(listingIndexable({ ownerVerified: true }), true);
  assert.equal(listingIndexable({ featured: true }), true);
  assert.equal(listingIndexable({ tier: 'spotlight' }), true);
  assert.equal(listingIndexable({ source: 'partner' }), true);
  assert.equal(listingIndexable({ partnerHref: '/barron' }), true);
  assert.equal(
    listingIndexable({ description: 'Family-owned since 1998, we restore antique furniture and sell estate pieces from across Central Texas.' }),
    true,
  );
});

function event(data: Partial<CollectionEntry<'events'>['data']>) {
  return { id: 'x', collection: 'events', data: { title: 'T', summary: 'S', schedule: 'timed', start: new Date(), ...data } } as CollectionEntry<'events'>;
}

test('past means the last day is before today in Chicago', () => {
  const now = new Date('2026-12-17T03:51:00Z'); // Dec 16, 9:51 PM CT
  assert.equal(isPastListing(event({ start: new Date('2026-11-07T06:00:00Z') }), now), true);
  assert.equal(isPastListing(event({ start: new Date('2026-12-16T15:00:00Z') }), now), false);
  // A run that started in November and ends Dec 26 is still current.
  assert.equal(isPastListing(event({ start: new Date('2026-11-07T06:00:00Z'), end: new Date('2026-12-26T06:00:00Z') }), now), false);
  // A date-only end before a timed start is ignored.
  assert.equal(isPastListing(event({ start: new Date('2026-12-25T00:00:00Z'), end: new Date('2026-12-24T06:00:00Z') }), now), false);
});

test('sitemap lastmod uses the edit date and never passes today in Chicago', () => {
  const now = new Date('2026-12-17T03:51:00Z');
  const future = event({ start: new Date('2027-03-01T18:00:00Z') });
  assert.equal(eventLastmod(future, now)?.toISOString().slice(0, 10), '2026-12-16');
  const edited = event({ start: new Date('2027-03-01T18:00:00Z'), updated: new Date('2026-12-02T10:00:00Z') } as never);
  assert.equal(eventLastmod(edited, now)?.toISOString().slice(0, 10), '2026-12-02');
  assert.equal(capLastmod(new Date('2027-01-05T00:00:00Z'), now)?.toISOString().slice(0, 10), '2026-12-16');
});

test('an evening forecast with only a Tonight period states the low and no high', () => {
  const base = { date: '2026-12-16', high: 38, low: 38, code: 1, rain: 0, inches: 0 };
  assert.equal(highLowPhrase({ ...base, hasHigh: false, hasLow: true }), 'a low of 38°');
  assert.equal(highLowPhrase({ ...base, high: 61, hasHigh: true, hasLow: true }), 'a high of 61° and a low of 38°');
  assert.equal(highLowPhrase({ ...base, hasHigh: false, hasLow: false }), '');
});

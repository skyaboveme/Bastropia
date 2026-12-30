import assert from 'node:assert/strict';
import test from 'node:test';
import type { CollectionEntry } from 'astro:content';
import { crawlSitemaps, renderSitemapIndex, renderUrlset } from './crawlSitemap.ts';

const now = new Date('2026-12-07T18:00:00Z');

function event(id: string, start: string): CollectionEntry<'events'> {
  return {
    id,
    collection: 'events',
    data: {
      title: id,
      summary: 'A described evening event with enough detail to stand on its own page.',
      start: new Date(start),
      schedule: 'timed',
      city: 'Elgin',
      venue: 'Depot',
      category: 'music',
      cost: 'Free',
      tier: 'community',
    },
  } as CollectionEntry<'events'>;
}

test('the crawl sitemaps keep stories and drop past events and directory slugs', () => {
  const sets = crawlSitemaps({
    now,
    news: [
      { id: 'bridge', data: { pubDate: new Date('2026-12-01T12:00:00Z'), image: '/images/news/bridge.jpg' } },
      { id: 'older', data: { pubDate: new Date('2026-10-01T12:00:00Z'), updated: new Date('2026-12-02T12:00:00Z') } },
    ],
    guides: [{ id: 'elgin', data: { updated: new Date('2026-11-01T12:00:00Z') } }],
    events: [event('soon', '2026-12-20T00:00:00Z'), event('gone', '2026-11-01T00:00:00Z')],
    topics: ['roads'],
    authors: [{ slug: 'ben-caxton' }],
    partners: [{ vanity: 'barron' }],
    social: [],
    updates: [],
  });
  assert.deepEqual(sets.stories.map((entry) => entry.path), ['/news/bridge', '/news/older']);
  assert.equal(sets.stories[1].lastmod?.toISOString(), '2026-12-02T12:00:00.000Z');
  assert.equal(sets.events.length, 1);
  assert.equal(sets.events[0].path, '/events/soon');
  assert.ok(sets.pages.some((entry) => entry.path === '/smithville'));
  assert.ok(sets.pages.some((entry) => entry.path === '/gas'));
  assert.ok(sets.pages.some((entry) => entry.path === '/pollen'));
  assert.ok(sets.pages.some((entry) => entry.path === '/grid'));
  assert.ok(sets.pages.some((entry) => entry.path === '/drought'));
  assert.ok(sets.pages.some((entry) => entry.path === '/property-tax'));
  assert.ok(sets.pages.some((entry) => entry.path === '/vote'));
  assert.ok(sets.pages.some((entry) => entry.path === '/featured-special'));
  assert.ok(sets.pages.some((entry) => entry.path === '/badge'));
  assert.ok(sets.pages.some((entry) => entry.path === '/archive'));
  assert.ok(sets.pages.some((entry) => entry.path === '/coming-to-bastrop'));
  assert.ok(sets.pages.some((entry) => entry.path === '/memories'));
  assert.ok(sets.pages.some((entry) => entry.path === '/memories/rules'));
  assert.ok(sets.pages.some((entry) => entry.path === '/memories/gallery'));
  assert.ok(sets.pages.some((entry) => entry.path === '/topics'));
  assert.ok(sets.pages.some((entry) => entry.path === '/topics/sh-71-and-roads'));
  assert.ok(sets.pages.some((entry) => entry.path === '/guides/elgin'));
  assert.equal(sets.pages.some((entry) => entry.path === '/handpicked-hair-studio'), false);
  const xml = renderUrlset(sets.stories, 'https://bastropia.com');
  assert.match(xml, /<loc>https:\/\/bastropia.com\/news\/bridge<\/loc>/);
  assert.match(xml, /<lastmod>2026-12-01<\/lastmod>/);
  const index = renderSitemapIndex([{ loc: 'https://bastropia.com/sitemap-stories.xml', lastmod: sets.stories[0].lastmod }], 'https://bastropia.com');
  assert.match(index, /<sitemapindex/);
  assert.match(index, /sitemap-stories.xml/);
});

test('pages sitemap lists indexable listings and lowercases Eats slugs to the canonical', () => {
  const sets = crawlSitemaps({
    now,
    news: [{ id: 'bridge', data: { pubDate: new Date('2026-12-01T12:00:00Z') } }],
    guides: [],
    events: [],
    topics: [],
    authors: [],
    partners: [{ vanity: 'barron' }],
    social: [],
    updates: [],
    eats: [{ slug: '602Brewing', photo: null }],
    listings: ['/skips-plumbing', '/tuck-law-pllc', '/the-owl', '/here-we-go-again'],
  });
  assert.ok(sets.pages.some((entry) => entry.path === '/eats/602brewing'));
  assert.equal(sets.pages.some((entry) => entry.path === '/eats/602Brewing'), false);
  assert.ok(sets.pages.some((entry) => entry.path === '/skips-plumbing'));
  assert.ok(sets.pages.some((entry) => entry.path === '/tuck-law-pllc'));
  assert.ok(sets.pages.some((entry) => entry.path === '/the-owl'));
});

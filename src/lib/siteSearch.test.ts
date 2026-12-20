import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SEARCH_LIMIT,
  matchSiteSearch,
  normalizeSearchText,
  type SiteSearchItem,
} from './siteSearch.ts';

const items: SiteSearchItem[] = [
  {
    title: 'Whataburger reopens on SH 71',
    kind: 'News',
    href: '/news/whataburger-bastrop-reopens-dec-8-sh-71',
    snippet: 'The Bastrop Whataburger is open again after the rebuild.',
    meta: 'Bastrop · December 8, 2026',
    haystack: 'Whataburger reopens on SH 71 The Bastrop Whataburger is open again after the rebuild. Bastrop food',
  },
  {
    title: 'Boo Bash',
    kind: 'Event',
    href: '/events/boo-bash',
    snippet: 'Halloween night on Main Street.',
    meta: 'Bastrop · October 31, 2026',
    haystack: 'Boo Bash Halloween night on Main Street. Bastrop Fisherman Park family',
  },
  {
    title: 'Moving to Bastrop County',
    kind: 'Guide',
    href: '/guides/moving-to-bastrop-county',
    snippet: 'A practical start for people settling in the county.',
    meta: 'Bastrop, Elgin, Smithville',
    haystack: 'Moving to Bastrop County A practical start for people settling in the county. Bastrop Elgin Smithville',
  },
  {
    title: 'Lost Pines Toyota',
    kind: 'Directory',
    href: '/lostpines',
    snippet: 'Car dealer in Bastrop.',
    meta: 'Bastrop · Auto dealer',
    haystack: 'Lost Pines Toyota Car dealer in Bastrop. Bastrop Auto dealer',
  },
  {
    title: 'Weather',
    kind: 'Page',
    href: '/weather',
    snippet: 'Bastrop County forecast and alerts.',
    meta: 'Page',
    haystack: 'Weather Bastrop County forecast and alerts. forecast rain',
  },
  {
    title: 'Smithville council sets utility debt charge',
    kind: 'News',
    href: '/news/smithville-council-dec-14-2026-utility-debt-charge-sh-95-floodplain-rules',
    snippet: 'Council action on SH 95 and floodplain rules.',
    meta: 'Smithville · December 14, 2026',
    haystack: 'Smithville council sets utility debt charge Council action on SH 95 and floodplain rules. Smithville',
  },
];

test('normalizeSearchText folds case, accents, and punctuation', () => {
  assert.equal(normalizeSearchText('  Bastrop’s  Café! '), 'bastrop s cafe');
});

test('an empty query matches nobody', () => {
  assert.deepEqual(matchSiteSearch(items, ''), { results: [], total: 0 });
  assert.deepEqual(matchSiteSearch(items, '   '), { results: [], total: 0 });
});

test('a title hit ranks above a snippet-only hit', () => {
  const found = matchSiteSearch(items, 'whataburger');
  assert.equal(found.total, 1);
  assert.equal(found.results[0]?.href, '/news/whataburger-bastrop-reopens-dec-8-sh-71');
  assert.equal(found.results[0]?.kind, 'News');
});

test('every query word must match', () => {
  const found = matchSiteSearch(items, 'smithville council');
  assert.deepEqual(
    found.results.map((item) => item.href),
    ['/news/smithville-council-dec-14-2026-utility-debt-charge-sh-95-floodplain-rules'],
  );
  assert.equal(matchSiteSearch(items, 'smithville whataburger').total, 0);
});

test('search is case-insensitive and finds guides, events, directory rows, and pages', () => {
  assert.equal(matchSiteSearch(items, 'BOO BASH').results[0]?.kind, 'Event');
  assert.equal(matchSiteSearch(items, 'moving to bastrop').results[0]?.kind, 'Guide');
  assert.equal(matchSiteSearch(items, 'lost pines toyota').results[0]?.kind, 'Directory');
  assert.equal(matchSiteSearch(items, 'forecast').results[0]?.href, '/weather');
});

test('a miss returns a clear empty result', () => {
  const found = matchSiteSearch(items, 'zzzz-no-such-place');
  assert.equal(found.total, 0);
  assert.deepEqual(found.results, []);
});

test('results stop at the live-search limit and still report the full total', () => {
  const many: SiteSearchItem[] = Array.from({ length: SEARCH_LIMIT + 5 }, (_, index) => ({
    title: `Market day ${index + 1}`,
    kind: 'Event',
    href: `/events/market-${index + 1}`,
    snippet: 'Saturday market.',
    meta: 'Bastrop',
    haystack: `Market day ${index + 1} Saturday market. Bastrop`,
  }));
  const found = matchSiteSearch(many, 'market');
  assert.equal(found.total, SEARCH_LIMIT + 5);
  assert.equal(found.results.length, SEARCH_LIMIT);
});

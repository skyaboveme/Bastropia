import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDirectoryCrawl, directoryItemList, isPlaceholderListing } from './directoryCrawl.ts';
import type { DirectoryIndexRow } from './directoryView.ts';

function row(name: string, id = `id-${name}`): DirectoryIndexRow {
  return { id, n: name, c: 'Plumber', t: 'Elgin', h: `/${name.toLowerCase().replace(/ /g, '-')}`, ph: '512-555-0100', pt: 'tel:+15125550100' };
}

test('a dot listing and maps:listing are not businesses', () => {
  assert.equal(isPlaceholderListing({ name: '.', id: 'maps:listing' }), true);
  assert.equal(isPlaceholderListing({ n: '.', id: 'other' }), true);
  assert.equal(isPlaceholderListing({ name: 'Ada Plumbing', id: 'biz1' }), false);
  const crawl = buildDirectoryCrawl([row('.' , 'maps:listing'), row('Ada Plumbing'), { id: 'x', n: '  ', c: '', t: '', h: '' }], ['Elgin']);
  assert.equal(crawl.total, 1);
  assert.equal(crawl.groups[0]?.items[0]?.name, 'Ada Plumbing');
  assert.equal(crawl.withPhone, 1);
});

test('the directory item list is name and url only', () => {
  const rows = Array.from({ length: 1247 }, (_, index) => row(`Shop ${index}`));
  const crawl = buildDirectoryCrawl(rows, ['Elgin']);
  const slim = directoryItemList(crawl, 'https://bastropia.com');
  const fat = {
    '@type': 'ItemList',
    numberOfItems: crawl.total,
    itemListElement: crawl.groups.flatMap((group) =>
      group.items.map((item, position) => ({
        '@type': 'ListItem',
        position: position + 1,
        item: {
          '@type': 'LocalBusiness',
          '@id': `https://bastropia.com${item.href}#business`,
          name: item.name,
          url: `https://bastropia.com${item.href}`,
          telephone: '+15125550100',
          address: { '@type': 'PostalAddress', addressLocality: item.town, addressRegion: 'TX', addressCountry: 'US' },
        },
      })),
    ),
  };
  const before = Buffer.byteLength(JSON.stringify(fat));
  const after = Buffer.byteLength(JSON.stringify(slim));
  assert.ok(after < before / 2, `${after} should be under half of ${before}`);
  const first = slim.itemListElement[0] as { name: string; url: string; item?: unknown };
  assert.equal(first.name, 'Shop 0');
  assert.equal(first.url, 'https://bastropia.com/shop-0');
  assert.equal(first.item, undefined);
  console.log(`jsonld bytes before ${before} after ${after}`);
});

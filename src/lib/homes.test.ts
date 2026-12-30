import assert from 'node:assert/strict';
import test from 'node:test';
import snapshot from '../data/homes/2026-12-01.json' with { type: 'json' };
import snapshotDec14 from '../data/homes/2026-12-14.json' with { type: 'json' };
import snapshotDec21 from '../data/homes/2026-12-21.json' with { type: 'json' };
import snapshotDec28 from '../data/homes/2026-12-28.json' with { type: 'json' };
import { countyHomeSearches, homesMapPoint, listedAgo, newestHomesPath, publicHomes } from './homes.ts';

test('the newest dated snapshot wins', () => {
  const picked = newestHomesPath([
    '/src/data/homes/2026-11-24.json',
    '/src/data/homes/2026-12-01.json',
    '/src/data/homes/README.md',
    '/src/data/homes/2026-02-31.json',
  ]);
  assert.equal(picked, '/src/data/homes/2026-12-01.json');
});

test('the Dec. 14 snapshot is the newest file and the public page uses its residential median', () => {
  const picked = newestHomesPath([
    '/src/data/homes/2026-12-01.json',
    '/src/data/homes/2026-12-07.json',
    '/src/data/homes/2026-12-14.json',
  ]);
  assert.equal(picked, '/src/data/homes/2026-12-14.json');
  const homes = publicHomes(snapshotDec14);
  assert.equal(homes.asOf, '2026-12-14');
  assert.equal(homes.asOfLabel, 'December 14, 2026');
  assert.equal(homes.newListings, 56);
  assert.equal(homes.medianListPriceResidential, 379900);
  assert.equal(homes.medianPricePerSqft, 209.92);
  assert.equal(homes.listings.length, 56);
  assert.equal(JSON.stringify(homes).includes('photoUrl'), false);
  assert.equal(JSON.stringify(homes).includes('zillowstatic'), false);
  assert.equal(homes.towns.find((town) => town.key === 'Paige')?.smallSample, true);
  assert.equal(homes.towns.find((town) => town.key === 'Elgin')?.smallSample, false);
});

test('the Dec. 21 snapshot is the newest file and the public page uses its residential median', () => {
  const picked = newestHomesPath([
    '/src/data/homes/2026-12-01.json',
    '/src/data/homes/2026-12-07.json',
    '/src/data/homes/2026-12-14.json',
    '/src/data/homes/2026-12-21.json',
  ]);
  assert.equal(picked, '/src/data/homes/2026-12-21.json');
  const homes = publicHomes(snapshotDec21);
  assert.equal(homes.asOf, '2026-12-21');
  assert.equal(homes.asOfLabel, 'December 21, 2026');
  assert.equal(homes.newListings, 69);
  assert.equal(homes.medianListPriceResidential, 337990);
  assert.equal(homes.medianPricePerSqft, 198.89);
  assert.equal(homes.listings.length, 69);
  assert.equal(JSON.stringify(homes).includes('photoUrl'), false);
  assert.equal(JSON.stringify(homes).includes('zillowstatic'), false);
  assert.equal(homes.towns.find((town) => town.key === 'Smithville')?.smallSample, true);
  assert.equal(homes.towns.find((town) => town.key === 'Bastrop')?.smallSample, false);
  assert.ok(homes.listings.every((item) => item.listingUrl.startsWith('https://')));
});

test('the Dec. 28 snapshot is the newest file and the public page uses its residential median', () => {
  const picked = newestHomesPath([
    '/src/data/homes/2026-12-01.json',
    '/src/data/homes/2026-12-07.json',
    '/src/data/homes/2026-12-14.json',
    '/src/data/homes/2026-12-21.json',
    '/src/data/homes/2026-12-28.json',
  ]);
  assert.equal(picked, '/src/data/homes/2026-12-28.json');
  const homes = publicHomes(snapshotDec28);
  assert.equal(homes.asOf, '2026-12-28');
  assert.equal(homes.asOfLabel, 'December 28, 2026');
  assert.equal(homes.newListings, 62);
  assert.equal(homes.medianListPriceResidential, 425990);
  assert.equal(homes.medianPricePerSqft, 201.15);
  assert.equal(homes.listings.length, 62);
  assert.equal(JSON.stringify(homes).includes('photoUrl'), false);
  assert.equal(JSON.stringify(homes).includes('zillowstatic'), false);
  assert.equal(homes.towns.find((town) => town.key === 'Smithville')?.smallSample, true);
  assert.equal(homes.towns.find((town) => town.key === 'Bastrop')?.smallSample, false);
  assert.ok(homes.listings.every((item) => item.listingUrl.startsWith('https://')));
});

test('the public snapshot drops photo URLs and flags small residential samples', () => {
  const homes = publicHomes(snapshot);
  assert.equal(homes.asOfLabel, 'December 1, 2026');
  assert.equal(homes.newListings, 73);
  assert.equal(homes.medianListPriceResidential, 422990);
  assert.equal(homes.medianPricePerSqft, 191.71);
  assert.deepEqual(
    homes.towns.map((town) => [town.label, town.smallSample]),
    [
      ['Bastrop', false],
      ['Elgin in Bastrop County', false],
      ['Smithville', true],
      ['Cedar Creek', false],
      ['Paige', true],
    ],
  );
  assert.equal(homes.listings.length, 73);
  const packed = JSON.stringify(homes);
  assert.equal(packed.includes('photoUrl'), false);
  assert.equal(packed.includes('zillowstatic'), false);
  const placed = homes.listings.filter((item) => item.latitude != null && item.longitude != null);
  assert.equal(placed.length, homes.listings.length);
  const pin = homesMapPoint(placed[0].latitude!, placed[0].longitude!);
  assert.ok(pin.x > 0 && pin.x < 640);
  assert.ok(pin.y > 0 && pin.y < 400);
  assert.deepEqual(
    countyHomeSearches.map((item) => item.name),
    ['Zillow', 'Realtor.com', 'Redfin', 'Homes.com', 'HAR.com'],
  );
  assert.ok(countyHomeSearches.every((item) => /bastrop/i.test(item.href)));
  assert.equal(listedAgo(0), 'Listed today');
  assert.equal(listedAgo(3), 'Listed about 3 days ago');
});

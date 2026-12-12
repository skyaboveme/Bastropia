import assert from 'node:assert/strict';
import test from 'node:test';
import {
  smallTownFacts,
  smallTownFilterCount,
  smallTownMatches,
  smallTownPartLabel,
  smallTownsSeries,
} from './smallTownsSeries.ts';

test('the small towns series lists ten stops and keeps Rosanky live', () => {
  assert.equal(smallTownsSeries.towns.length, 10);
  assert.deepEqual(
    smallTownsSeries.towns.map((town) => town.part),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  );
  const rosanky = smallTownsSeries.towns[0];
  assert.equal(rosanky.slug, 'rosanky');
  assert.equal(rosanky.status, 'live');
  assert.equal(rosanky.url, '/news/small-towns-bastrop-county-rosanky-texas-guide');
  assert.equal(smallTownPartLabel(1), 'Part 1');
  assert.equal(smallTownPartLabel(10), 'Guide');
  assert.equal(
    smallTownFacts(rosanky),
    '1,473 in 2020 · ZIP 78953 · 17 miles, 25 min from the courthouse',
  );

  const redRock = smallTownsSeries.towns.find((town) => town.slug === 'red-rock');
  assert.equal(redRock?.status, 'live');
  assert.equal(redRock?.url, '/news/small-towns-bastrop-county-red-rock-texas-guide');
  assert.equal(redRock?.zip, '78662');
  assert.equal(redRock?.pop2020, 410);
  assert.equal(redRock?.driveMiles, 16);
  assert.equal(redRock?.driveMinutes, 22);
  assert.equal(redRock?.hook, "Named, the story goes, for a red rock in a settler's chimney.");
  assert.equal(
    smallTownFacts(redRock!),
    '410 in 2020 · ZIP 78662 · 16 miles, 22 min from the courthouse',
  );
  assert.equal(smallTownMatches(redRock!, 'live'), true);
  assert.equal(smallTownMatches(redRock!, 'coming'), false);

  const stringPrairie = smallTownsSeries.towns.find((town) => town.slug === 'stringprairie');
  assert.equal(stringPrairie?.pop2020, null);
  assert.equal(stringPrairie?.zip, null);
  assert.equal(smallTownsSeries.towns.some((town) => town.slug === 'dale'), false);
  const paige = smallTownsSeries.towns.find((town) => town.slug === 'paige');
  assert.equal(paige?.status, 'live');
  assert.equal(paige?.url, '/news/small-towns-bastrop-county-paige-texas-guide');
  assert.equal(paige?.zip, '78659');
  assert.equal(paige?.pop2020, 278);
  assert.equal(paige?.driveMiles, 15);
  assert.equal(paige?.driveMinutes, 19);
  assert.equal(paige?.hook, 'Railroad water stop turned German cotton town on U.S. 290.');
  assert.equal(
    smallTownFacts(paige!),
    '278 in 2020 · ZIP 78659 · 15 miles, 19 min from the courthouse',
  );

  const mcdade = smallTownsSeries.towns.find((town) => town.slug === 'mcdade');
  assert.equal(mcdade?.status, 'live');
  assert.equal(mcdade?.url, '/news/small-towns-bastrop-county-mcdade-texas-guide');
  assert.equal(mcdade?.zip, '78650');
  assert.equal(mcdade?.pop2020, 720);
  assert.equal(mcdade?.driveMiles, 16);
  assert.equal(mcdade?.driveMinutes, 27);
  assert.equal(
    mcdade?.hook,
    'Old Tie City rail stop: 1883 Christmas feud, a saloon museum and the Watermelon Festival.',
  );
  assert.equal(
    smallTownFacts(mcdade!),
    '720 in 2020 · ZIP 78650 · 16 miles, 27 min from the courthouse',
  );

  const rockne = smallTownsSeries.towns.find((town) => town.slug === 'rockne');
  assert.equal(rockne?.status, 'live');
  assert.equal(rockne?.url, '/news/small-towns-bastrop-county-rockne-texas-guide');
  assert.equal(rockne?.zip, '78602');
  assert.equal(rockne?.pop2020, null);
  assert.equal(rockne?.driveMiles, 13);
  assert.equal(rockne?.driveMinutes, 18);
  assert.equal(rockne?.hook, "A German Catholic farm town that later took Knute Rockne's name.");
  assert.equal(
    smallTownFacts(rockne!),
    'ZIP 78602 · 13 miles, 18 min from the courthouse',
  );
  assert.equal(smallTownMatches(rockne!, 'live'), true);
  assert.equal(smallTownMatches(rockne!, 'coming'), false);

  const cedarCreek = smallTownsSeries.towns.find((town) => town.slug === 'cedar-creek');
  assert.equal(cedarCreek?.status, 'live');
  assert.equal(cedarCreek?.url, '/news/small-towns-bastrop-county-cedar-creek-texas-guide');
  assert.equal(cedarCreek?.zip, '78612');
  assert.equal(cedarCreek?.pop2020, 3154);
  assert.equal(cedarCreek?.driveMiles, 13);
  assert.equal(cedarCreek?.driveMinutes, 17);
  assert.equal(cedarCreek?.hook, "1832 creekside settlement turned the county's fast-growing western gateway.");
  assert.equal(
    smallTownFacts(cedarCreek!),
    '3,154 in 2020 · ZIP 78612 · 13 miles, 17 min from the courthouse',
  );
  assert.equal(smallTownMatches(cedarCreek!, 'live'), true);

  const wyldwood = smallTownsSeries.towns.find((town) => town.slug === 'wyldwood');
  assert.equal(wyldwood?.status, 'live');
  assert.equal(wyldwood?.url, '/news/small-towns-bastrop-county-wyldwood-circle-d-texas-guide');
  assert.equal(smallTownMatches(wyldwood!, 'live'), true);

  const campSwift = smallTownsSeries.towns.find((town) => town.slug === 'camp-swift');
  assert.equal(campSwift?.status, 'live');
  assert.equal(campSwift?.url, '/news/small-towns-bastrop-county-camp-swift-texas-guide');

  assert.equal(stringPrairie?.status, 'live');
  assert.equal(stringPrairie?.url, '/news/small-towns-bastrop-county-string-prairie-upton-jeddo-texas-guide');
  assert.notEqual(stringPrairie?.url, '/stringprairie');
  assert.equal(smallTownMatches(stringPrairie!, 'live'), true);
  assert.equal(smallTownMatches(stringPrairie!, 'coming'), false);

  const guide = smallTownsSeries.towns.find((town) => town.part === 10);
  assert.equal(guide?.slug, 'small-towns-of-bastrop-county-guide');
  assert.equal(guide?.status, 'live');
  assert.equal(guide?.url, '/news/small-towns-of-bastrop-county-guide');

  const nextStops = smallTownsSeries.towns.filter((town) => town.status === 'next').map((town) => town.slug);
  assert.deepEqual(nextStops, []);
  assert.equal(smallTownsSeries.towns.every((town) => town.status === 'live'), true);

  assert.equal(smallTownFilterCount('all'), 10);
  assert.equal(smallTownFilterCount('live'), 10);
  assert.equal(smallTownFilterCount('coming'), 0);

  assert.deepEqual(
    smallTownsSeries.towns.map((town) => town.image),
    [
      '/images/news/small-towns-bastrop-county-rosanky-texas-guide.jpg',
      '/images/news/small-towns-bastrop-county-red-rock-texas-guide.jpg',
      '/images/news/small-towns-bastrop-county-rockne-texas-guide.jpg',
      '/images/news/small-towns-bastrop-county-paige-texas-guide.jpg',
      '/images/news/small-towns-bastrop-county-mcdade-texas-guide.jpg',
      '/images/news/small-towns-bastrop-county-cedar-creek-texas-guide.jpg',
      '/images/news/small-towns-bastrop-county-wyldwood-circle-d-texas-guide.jpg',
      '/images/news/small-towns-bastrop-county-camp-swift-texas-guide.jpg',
      '/images/news/small-towns-bastrop-county-string-prairie-upton-jeddo-texas-guide.jpg',
      '/images/news/small-towns-of-bastrop-county-guide/small-towns-county-map-2026.jpg',
    ],
  );
  assert.equal(
    smallTownsSeries.towns.every((town) => town.image.startsWith('/images/news/') && town.imageAlt.trim().length > 20),
    true,
  );
});

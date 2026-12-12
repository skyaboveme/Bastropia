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
  assert.equal(redRock?.status, 'next');
  assert.equal(redRock?.url, null);
  assert.equal(smallTownMatches(redRock!, 'coming'), true);
  assert.equal(smallTownMatches(redRock!, 'live'), false);

  for (const slug of ['rockne', 'stringprairie']) {
    const town = smallTownsSeries.towns.find((item) => item.slug === slug);
    assert.equal(town?.pop2020, null);
    assert.equal(town?.zip, null);
  }
  assert.equal(smallTownsSeries.towns.some((town) => town.slug === 'dale'), false);
  assert.equal(smallTownFilterCount('all'), 10);
  assert.equal(smallTownFilterCount('live'), 1);
  assert.equal(smallTownFilterCount('coming'), 9);
});

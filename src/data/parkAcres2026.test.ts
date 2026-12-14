import assert from 'node:assert/strict';
import test from 'node:test';
import {
  acresPerThousand,
  acresToMedian,
  formatGap,
  barMax,
  barShare,
  countyAcres,
  formatAcres,
  parkBars,
  visibleBars,
} from './parkAcres2026.ts';

test('the comparison bars keep the published acreage', () => {
  assert.equal(parkBars.length, 10);
  assert.equal(parkBars[0].acres, 5.5);
  assert.equal(parkBars[3].acres, 71);
  assert.equal(parkBars[4].acres, 25.1);
  assert.equal(parkBars[8].acres, 1240);
  assert.equal(parkBars[9].acres, 2740);
  assert.equal(formatAcres(5.5), '5.5 acres');
  assert.equal(formatAcres(1140), '1,140 acres');
  assert.equal(formatAcres(2740), '2,740 acres');
});

test('county parks only uses the three parks and an 80-acre scale', () => {
  const county = visibleBars(true);
  assert.deepEqual(
    county.map((bar) => bar.acres),
    [5.5, 28.5, 37.2],
  );
  assert.equal(barMax(true), 80);
  assert.equal(barMax(false), 3000);
  assert.equal(Math.round(barShare(37.2, 80)), 47);
  assert.equal(Math.round(barShare(2740, 3000)), 91);
});

test('parkland per resident uses 71 acres, or 96.1 with Thousand Oaks', () => {
  assert.equal(countyAcres(false), 71);
  assert.equal(countyAcres(true), 96.1);
  assert.equal(acresPerThousand(71, 118_908), '0.60');
  assert.equal(acresPerThousand(71, 88_723), '0.80');
  assert.equal(acresPerThousand(96.1, 118_908), '0.81');
  assert.equal(acresPerThousand(96.1, 80_000), '1.2');
  assert.equal(acresToMedian(71, 118_908), 1070);
  assert.equal(acresToMedian(71, 88_723), 780);
  assert.equal(acresToMedian(96.1, 118_908), 1050);
  assert.equal(formatGap(71, 118_908), '1,070');
  assert.equal(formatGap(96.1, 118_908), '1,050');
});

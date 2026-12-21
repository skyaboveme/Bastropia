import assert from 'node:assert/strict';
import test from 'node:test';
import { comingOpened, comingUpcoming } from './comingToBastrop.ts';

const openedNames = [
  'Whataburger',
  'Bastrop Opera House annex',
  'Mr. Brew',
  "Lupita's Kitchen Bar & Grill",
  'Magnolia Row Boutique',
  "Doug's Boys Pig & Loaf",
  'Si Baby-Q',
];

test('already-open places leave the upcoming list and sit under Already open', () => {
  const upcoming = comingUpcoming();
  for (const name of openedNames) {
    assert.equal(upcoming.some((item) => item.name === name), false);
  }
  assert.equal(upcoming.every((item) => item.status === 'announced' || item.status === 'under construction' || item.status === 'opening soon'), true);
  assert.deepEqual(
    upcoming.slice(0, 3).map((item) => item.name),
    ['National Bank & Trust', 'Burlington', "Dick's Sporting Goods"],
  );

  const opened = comingOpened();
  assert.deepEqual(
    opened.map((item) => item.name).sort(),
    [...openedNames].sort(),
  );
  assert.equal(opened.every((item) => item.status === 'open now' || item.status === 'reopened'), true);
});

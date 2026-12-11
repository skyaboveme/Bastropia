import assert from 'node:assert/strict';
import test from 'node:test';
import { comingOpened, comingUpcoming } from './comingToBastrop.ts';

test('the opera house annex has left the upcoming list', () => {
  const upcoming = comingUpcoming();
  assert.equal(upcoming.some((item) => item.name === 'Bastrop Opera House annex'), false);
  assert.equal(upcoming[0]?.name, 'National Bank & Trust');
  assert.equal(upcoming[0]?.status, 'under construction');
  assert.equal(upcoming[1]?.name, 'Whataburger');
  assert.equal(upcoming[1]?.status, 'open now');
  const opened = comingOpened();
  assert.deepEqual(opened.map((item) => item.name), ['Bastrop Opera House annex']);
  assert.equal(opened[0]?.status, 'open now');
});

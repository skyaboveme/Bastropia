import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHRISTMAS_CLOSURES_HREF,
  christmasCountdown,
  christmasOverride,
  isChristmasSeason,
} from './christmas.ts';

const atChicago = (iso: string) => new Date(iso);

test('Christmas flair is active on Dec. 21 through Dec. 26 in Chicago', () => {
  assert.equal(isChristmasSeason(atChicago('2026-12-21T00:00:00-06:00')), true);
  assert.equal(isChristmasSeason(atChicago('2026-12-21T10:14:00-06:00')), true);
  assert.equal(isChristmasSeason(atChicago('2026-12-24T18:00:00-06:00')), true);
  assert.equal(isChristmasSeason(atChicago('2026-12-25T12:00:00-06:00')), true);
  assert.equal(isChristmasSeason(atChicago('2026-12-26T23:59:59-06:00')), true);
});

test('Christmas flair is inactive on Dec. 27 in Chicago and later', () => {
  assert.equal(isChristmasSeason(atChicago('2026-12-27T00:00:00-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2026-12-27T08:00:00-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2026-12-31T23:59:59-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2027-01-01T00:00:00-06:00')), false);
});

test('Christmas flair stays off before Dec. 21, 2026 in Chicago', () => {
  assert.equal(isChristmasSeason(atChicago('2026-12-20T23:59:59-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2025-12-25T12:00:00-06:00')), false);
});

test('the UTC instant just after Chicago midnight on Dec. 27 turns the season off', () => {
  // 2026-12-27 00:00:00 CT is 2026-12-27 06:00:00 UTC.
  assert.equal(isChristmasSeason(atChicago('2026-12-27T05:59:59.999Z')), true);
  assert.equal(isChristmasSeason(atChicago('2026-12-27T06:00:00.000Z')), false);
});

test('query override can force the season on or off without changing the calendar', () => {
  const during = atChicago('2026-12-22T09:00:00-06:00');
  const after = atChicago('2026-12-27T09:00:00-06:00');
  assert.equal(christmasOverride('?christmas=1'), true);
  assert.equal(christmasOverride('christmas=0'), false);
  assert.equal(christmasOverride('?town=Elgin'), null);
  assert.equal(isChristmasSeason(after, true), true);
  assert.equal(isChristmasSeason(during, false), false);
  assert.equal(isChristmasSeason(during, null), true);
});

test('the homepage countdown names the days left, then Merry Christmas', () => {
  assert.equal(christmasCountdown(atChicago('2026-12-21T08:00:00-06:00')), '4 days until Christmas');
  assert.equal(christmasCountdown(atChicago('2026-12-24T08:00:00-06:00')), '1 day until Christmas');
  assert.equal(christmasCountdown(atChicago('2026-12-25T08:00:00-06:00')), 'Merry Christmas');
  assert.equal(christmasCountdown(atChicago('2026-12-26T08:00:00-06:00')), 'Merry Christmas');
});

test('the Christmas Week closures story keeps the Dec. 21 slug', () => {
  assert.equal(
    CHRISTMAS_CLOSURES_HREF,
    '/news/bastrop-county-christmas-week-2026-closures-trash-schedule-eve-services',
  );
});

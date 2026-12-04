import assert from 'node:assert/strict';
import test from 'node:test';
import { nextVisit, publishedAfter, readVisit } from './visitNew.ts';

test('a first visit shows no badges and stores the arrival', () => {
  const plan = nextVisit(null, 1_000, false);
  assert.equal(plan.show, false);
  assert.equal(plan.cutoff, null);
  assert.deepEqual(plan.next, { seen: null, visit: 1_000 });
});

test('the next visit badges against the previous arrival and keeps that cutoff in the same session', () => {
  const first = nextVisit(null, 1_000, false).next;
  const again = nextVisit(first, 5_000, false);
  assert.equal(again.show, true);
  assert.equal(again.cutoff, 1_000);
  const laterPage = nextVisit(again.next, 9_000, true);
  assert.equal(laterPage.cutoff, 1_000);
  assert.equal(laterPage.next.visit, 5_000);
});

test('a story published after the cutoff is new', () => {
  const cutoff = Date.parse('2026-12-01T12:00:00Z');
  assert.equal(publishedAfter('2026-12-03T15:00:00.000Z', cutoff), true);
  assert.equal(publishedAfter('2026-11-30T15:00:00.000Z', cutoff), false);
  assert.equal(publishedAfter('', cutoff), false);
});

test('a broken stored value counts as a first visit', () => {
  assert.equal(readVisit('yesterday'), null);
  assert.equal(readVisit('{"seen":1}'), null);
  assert.deepEqual(readVisit('{"seen":null,"visit":20}'), { seen: null, visit: 20 });
});

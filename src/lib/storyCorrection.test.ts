import assert from 'node:assert/strict';
import test from 'node:test';
import { storyCorrection } from './storyCorrection.ts';

const pubDate = new Date('2026-12-01T08:00:00-06:00');
const updated = new Date('2026-12-02T09:00:00-06:00');
const correctionDate = new Date('2026-12-03T10:00:00-06:00');

test('a story with no correction note stays unlabeled', () => {
  assert.equal(storyCorrection({ pubDate }), undefined);
  assert.equal(storyCorrection({ correction: '   ', pubDate }), undefined);
});

test('a correction note uses its own date, then the updated date', () => {
  assert.deepEqual(storyCorrection({ correction: 'The vote was 3-2.', correctionDate, updated, pubDate }), {
    note: 'The vote was 3-2.',
    date: correctionDate,
  });
  assert.deepEqual(storyCorrection({ correction: 'The vote was 3-2.', updated, pubDate }), {
    note: 'The vote was 3-2.',
    date: updated,
  });
  assert.deepEqual(storyCorrection({ correction: 'The vote was 3-2.', pubDate }), {
    note: 'The vote was 3-2.',
    date: pubDate,
  });
});

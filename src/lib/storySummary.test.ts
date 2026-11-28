import assert from 'node:assert/strict';
import test from 'node:test';
import { firstSentences, storyBlurb } from './storySummary.ts';

test('a summary or description is used before any sentence is copied', () => {
  assert.deepEqual(
    storyBlurb({ summary: 'A written summary.', description: 'The lede.', keyFacts: ['One fact'] }),
    { points: [], text: 'A written summary.' },
  );
  assert.deepEqual(storyBlurb({ description: 'The lede.', keyFacts: ['One fact', ' '] }), {
    points: ['One fact'],
    text: '',
  });
  assert.equal(storyBlurb({ description: 'The lede.' }).text, 'The lede.');
});

test('the fallback is the first sentences of the story, not a new sentence', () => {
  const text = firstSentences('The bridge opens Thursday. Crews finished the deck. Lights were tested. A fourth sentence stays out.');
  assert.equal(text, 'The bridge opens Thursday. Crews finished the deck. Lights were tested.');
  assert.equal(storyBlurb({ body: 'One sentence only' }).text, 'One sentence only');
});

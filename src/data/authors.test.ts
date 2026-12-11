import assert from 'node:assert/strict';
import test from 'node:test';
import { isAiDesk, storyAuthor, storyAuthorSlug } from './authors.ts';

test('an explicit masthead slug wins, and an omitted or unknown slug falls back', () => {
  assert.equal(storyAuthorSlug('some-story', 'larry-duke'), 'larry-duke');
  assert.equal(storyAuthor('some-story', 'larry-duke').name, 'Larry Duke');
  assert.equal(storyAuthor('some-story', 'larry-duke').jobTitle, 'Reporter');

  assert.equal(storyAuthorSlug('bastropia-daily-2026-11-29', undefined), 'michael-smith');
  assert.equal(storyAuthorSlug('some-story', undefined), 'ben-caxton');

  assert.equal(storyAuthor('weekend-story', 'anne').name, 'Anne');
  assert.equal(storyAuthor('weather-story', 'dorcas').jobTitle, 'Reporter');
  assert.equal(storyAuthor('court-story', 'dawn-ardent').name, 'Dawn Ardent');
  assert.equal(storyAuthor('court-story', 'dawn-ardent').jobTitle, 'Government Reporter');

  assert.equal(storyAuthorSlug('some-story', 'not-a-person'), 'ben-caxton');
  assert.equal(storyAuthorSlug('bastropia-daily-2026-11-29', 'not-a-person'), 'michael-smith');

  assert.equal(isAiDesk(storyAuthor('some-story', 'ben-caxton')), true);
  assert.equal(isAiDesk(storyAuthor('some-story', 'miriam')), true);
  assert.equal(isAiDesk({ aiDesk: false }), false);
  assert.equal(isAiDesk({}), true);
});

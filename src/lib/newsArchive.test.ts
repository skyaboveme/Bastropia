import assert from 'node:assert/strict';
import test from 'node:test';
import { newsPageDescription, newsPageTitle } from './newsArchive.ts';

test('each news archive page has its own title and description', () => {
  assert.equal(newsPageTitle(2), 'News, page 2');
  assert.equal(newsPageTitle(3), 'News, page 3');
  assert.notEqual(newsPageDescription(2), newsPageDescription(3));
  assert.match(newsPageDescription(2), /page 2/i);
  assert.match(newsPageDescription(11), /page 11/i);
  assert.ok(newsPageDescription(2).length >= 50 && newsPageDescription(2).length <= 160);
});

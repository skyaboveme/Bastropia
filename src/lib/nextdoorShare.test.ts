import assert from 'node:assert/strict';
import test from 'node:test';
import { nextdoorShareHref } from './nextdoorShare.ts';

test('Nextdoor share uses ShareKit with source and an encoded body', () => {
  const href = nextdoorShareHref('https://bastropia.com/news/example-story', 'A Bastrop story');
  const url = new URL(href);
  assert.equal(url.origin + url.pathname, 'https://nextdoor.com/sharekit/');
  assert.equal(url.searchParams.get('source'), 'bastropia');
  assert.equal(url.searchParams.get('body'), 'A Bastrop story https://bastropia.com/news/example-story');
});

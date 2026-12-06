import assert from 'node:assert/strict';
import test from 'node:test';
import { isBlockedSource } from './blockedSources.ts';

test('Community Impact and Smithville Texas News stay blocked by host and name', () => {
  assert.equal(isBlockedSource({ href: 'https://communityimpact.com/bastrop-cedar-creek/business/story/' }), true);
  assert.equal(isBlockedSource({ href: 'https://www.communityimpact.com/rss/bastrop-cedar-creek/' }), true);
  assert.equal(isBlockedSource({ name: 'Community Impact' }), true);
  assert.equal(isBlockedSource({ name: 'Community Impact · Bastrop' }), true);
  assert.equal(isBlockedSource({ href: 'https://smithvilletexasnews.com/story' }), true);
  assert.equal(isBlockedSource({ href: 'https://www.SmithvilleTexasNews.com/a' }), true);
  assert.equal(isBlockedSource({ name: 'Smithville Texas News' }), true);
  assert.equal(isBlockedSource({ href: 'https://www.kxan.com/news/local/bastrop/' }), false);
  assert.equal(isBlockedSource({ name: 'Smithville' }), false);
  assert.equal(isBlockedSource({ href: 'https://www.smithvilleisd.org/' }), false);
});

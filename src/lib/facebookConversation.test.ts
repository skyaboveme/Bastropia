import assert from 'node:assert/strict';
import test from 'node:test';
import { BASTROPIA_FACEBOOK, facebookConversationHref } from './facebookConversation.ts';

test('a story without facebookPostUrl opens the Bastropia page', () => {
  assert.equal(facebookConversationHref(undefined), BASTROPIA_FACEBOOK);
  assert.equal(facebookConversationHref(''), BASTROPIA_FACEBOOK);
  assert.equal(facebookConversationHref('   '), BASTROPIA_FACEBOOK);
  assert.equal(
    facebookConversationHref('https://www.facebook.com/bastropia/posts/1'),
    'https://www.facebook.com/bastropia/posts/1',
  );
});

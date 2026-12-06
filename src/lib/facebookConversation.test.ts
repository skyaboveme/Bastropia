import assert from 'node:assert/strict';
import test from 'node:test';
import { BASTROPIA_FACEBOOK, facebookConversationHref } from './facebookConversation.ts';

test('Comment on Facebook always opens the Bastropia page', () => {
  assert.equal(facebookConversationHref(), BASTROPIA_FACEBOOK);
  assert.equal(facebookConversationHref(undefined), BASTROPIA_FACEBOOK);
  assert.equal(facebookConversationHref(''), BASTROPIA_FACEBOOK);
  assert.equal(
    facebookConversationHref('https://www.facebook.com/122110733901525900/posts/122115092277525900'),
    BASTROPIA_FACEBOOK,
  );
});

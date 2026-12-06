import assert from 'node:assert/strict';
import test from 'node:test';
import { BASTROPIA_FACEBOOK, facebookConversationHref } from './facebookConversation.ts';

test('Comment on Facebook opens the story post, or the Bastropia page when none is set', () => {
  assert.equal(facebookConversationHref(undefined), BASTROPIA_FACEBOOK);
  assert.equal(facebookConversationHref(''), BASTROPIA_FACEBOOK);
  assert.equal(facebookConversationHref('   '), BASTROPIA_FACEBOOK);
  assert.equal(
    facebookConversationHref('https://www.facebook.com/122110733901525900/posts/122115092277525900'),
    'https://www.facebook.com/122110733901525900/posts/122115092277525900',
  );
});

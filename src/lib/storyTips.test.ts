import assert from 'node:assert/strict';
import test from 'node:test';
import { parseStoryTip, storyTipKind, storyTipSlug, storyTipThanks } from './storyTips.ts';

test('a story tip needs a type and a short message, and email stays optional', () => {
  assert.deepEqual(parseStoryTip({ bastro_hp: 'bot', kind: 'tip', message: 'A long enough note for the desk.' }), {
    honeypot: true,
  });
  assert.equal(parseStoryTip({ kind: '', message: 'A long enough note for the desk.' }).ok, false);
  assert.equal(parseStoryTip({ kind: 'tip', message: 'short' }).ok, false);
  assert.equal(parseStoryTip({ kind: 'correction', message: 'The date in paragraph two is wrong.', email: 'nope' }).ok, false);
  const parsed = parseStoryTip({
    kind: 'News tip',
    message: 'The low water crossing on FM 969 is closed after the rain.',
    name: 'Ada',
    story: '/news/fm-969-crossing',
  });
  assert.equal(parsed.honeypot, false);
  if (parsed.honeypot || !parsed.ok) throw new Error('expected a valid tip');
  assert.equal(parsed.fields.kind, 'tip');
  assert.equal(parsed.fields.email, '');
  assert.equal(parsed.fields.storySlug, 'fm-969-crossing');
});

test('tip kinds and slugs stay on the two desk choices', () => {
  assert.equal(storyTipKind('Correction'), 'correction');
  assert.equal(storyTipKind('weather'), '');
  assert.equal(storyTipSlug('smithville-sh-95'), 'smithville-sh-95');
  assert.equal(storyTipSlug('../secret'), '');
  assert.match(storyTipThanks('correction'), /correction/);
});

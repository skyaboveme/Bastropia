import assert from 'node:assert/strict';
import test from 'node:test';
import { isStorySubhead, markStorySubheads } from './storySubhead.mjs';

const strong = (value: string) => ({
  type: 'element',
  tagName: 'strong',
  properties: {},
  children: [{ type: 'text', value }],
});

test('a paragraph that is only a strong is a story subhead', () => {
  const paragraph = { type: 'element', tagName: 'p', properties: {}, children: [strong('Lights for Pine Street')] };
  assert.equal(isStorySubhead(paragraph), true);
  const marked = markStorySubheads([paragraph]);
  assert.equal(marked.changed, true);
  assert.deepEqual(marked.nodes[0].properties.className, ['story-subhead']);
});

test('whitespace around a lone strong still counts as a subhead', () => {
  const paragraph = {
    type: 'element',
    tagName: 'p',
    properties: {},
    children: [
      { type: 'text', value: '\n' },
      strong('Sources'),
      { type: 'text', value: '  ' },
    ],
  };
  assert.equal(isStorySubhead(paragraph), true);
});

test('a bold lead followed by body text is not a subhead', () => {
  const paragraph = {
    type: 'element',
    tagName: 'p',
    properties: {},
    children: [
      strong('On Dec. 13, 1990,'),
      { type: 'text', value: ' the Bastrop Advertiser told readers...' },
    ],
  };
  assert.equal(isStorySubhead(paragraph), false);
  const marked = markStorySubheads([paragraph]);
  assert.equal(marked.changed, false);
  assert.equal(marked.nodes[0].properties.className, undefined);
});

test('two strong elements in one paragraph are not a subhead', () => {
  const paragraph = {
    type: 'element',
    tagName: 'p',
    properties: {},
    children: [strong('What it means'), strong('for you')],
  };
  assert.equal(isStorySubhead(paragraph), false);
});

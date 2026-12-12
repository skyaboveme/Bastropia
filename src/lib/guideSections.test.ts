import assert from 'node:assert/strict';
import test from 'node:test';
import { groupGuideChildren } from './guideSections.mjs';

function run(path: string, children: unknown[]) {
  if (!path.includes('/content/guides/')) return children;
  return groupGuideChildren(children);
}

test('guide markdown is grouped into a lead card and checkable sections', () => {
  const h2 = { type: 'element', tagName: 'h2', properties: { id: 'claim-google' }, children: [{ type: 'text', value: 'Claim Google' }] };
  const list = {
    type: 'element',
    tagName: 'ul',
    properties: {},
    children: [{ type: 'element', tagName: 'li', properties: {}, children: [{ type: 'text', value: 'Add photos' }] }],
  };
  const children = run('/repo/src/content/guides/get-found.mdx', [
    { type: 'element', tagName: 'p', properties: {}, children: [{ type: 'text', value: 'Start here.' }] },
    h2,
    list,
  ]);
  assert.equal(children[0].tagName, 'div');
  assert.equal(children[0].properties.className[0], 'guide-lead');
  assert.equal(children[1].tagName, 'section');
  assert.equal(children[1].properties.dataGuideSection, 'claim-google');
  assert.equal(children[1].children[1].properties.className[0], 'guide-tasks');
  const input = children[1].children[1].children[0].children[0].children[0];
  assert.equal(input.properties.dataGuideStep, 'claim-google-task-1');
});

test('news markdown is not wrapped', () => {
  const children = [{ type: 'element', tagName: 'h2', properties: { id: 'one' }, children: [] }];
  const next = run('/repo/src/content/news/story.mdx', children);
  assert.equal(next[0].tagName, 'h2');
});

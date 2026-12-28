import assert from 'node:assert/strict';
import test from 'node:test';
import { storyMarkdown } from './storyMarkdown.ts';

test('a markdown story names the title, date, author, canonical URL, summary, body, and sources', () => {
  const text = storyMarkdown({
    id: 'example-story',
    body: 'The council met Monday.\n\nimport StatBox from "../../components/StatBox.astro";\n\n<StatBox value="3" label="votes" />\n\nThe vote was 3-0.',
    data: {
      title: 'Council vote',
      description: 'The council approved the item.',
      pubDate: new Date('2026-12-21T12:00:00Z'),
      place: 'Bastrop',
      author: 'larry-duke',
      sources: [{ name: 'City agenda', url: 'https://example.com/agenda' }],
    },
  });
  assert.match(text, /^# Council vote/m);
  assert.match(text, /Published: 2026-12-21T12:00:00.000Z/);
  assert.match(text, /Author: Larry Duke/);
  assert.match(text, /Canonical: https:\/\/bastropia.com\/news\/example-story/);
  assert.match(text, /The council approved the item/);
  assert.match(text, /The council met Monday/);
  assert.match(text, /The vote was 3-0/);
  assert.doesNotMatch(text, /StatBox/);
  assert.match(text, /\[City agenda\]\(https:\/\/example.com\/agenda\)/);
});

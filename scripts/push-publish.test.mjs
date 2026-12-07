import assert from 'node:assert/strict';
import test from 'node:test';
import { dueStories, loadNewsStories, parseNewsFile, publishDueStories, pushNoteForStory } from './push-publish.mjs';

const sample = `---
title: "Just opened in Bastrop County: Café Duende"
description: "A first weekly look at places that have opened."
pubDate: 2026-12-01T20:25:00-06:00
place: Bastrop County
---

Body.
`;

test('a news file keeps the title, description, and time', () => {
  const parsed = parseNewsFile(sample);
  assert.equal(parsed.title, 'Just opened in Bastrop County: Café Duende');
  assert.equal(parsed.description, 'A first weekly look at places that have opened.');
  assert.equal(parsed.pubDate, Date.parse('2026-12-01T20:25:00-06:00'));
});

test('only a story from the last 36 hours is due', () => {
  const now = Date.parse('2026-12-02T12:00:00Z');
  const stories = [
    { slug: 'fresh', title: 'Fresh', description: 'Today', pubDate: now - 2 * 60 * 60 * 1000 },
    { slug: 'old', title: 'Old', description: 'Last week', pubDate: now - 40 * 60 * 60 * 1000 },
  ];
  const due = dueStories(stories, now);
  assert.deepEqual(due.map((story) => story.slug), ['fresh']);
  assert.equal(pushNoteForStory(due[0]).url, '/news/fresh');
  assert.equal(pushNoteForStory(due[0]).id, 'news:fresh');
});

test('a publish posts each due story once and skips when the token is missing', async () => {
  const calls = [];
  const now = Date.parse('2026-12-02T12:00:00Z');
  const stories = [{ slug: 'fresh', title: 'Fresh', description: 'Today', pubDate: now - 1000 }];
  const skipped = await publishDueStories({ origin: 'https://bastropia.com', token: '', stories, now });
  assert.equal(skipped.skipped, 'token');
  const sent = await publishDueStories({
    origin: 'https://bastropia.com/',
    token: 'test-token',
    stories,
    now,
    fetchImpl: async (url, init) => {
      calls.push({ url, authorization: init.headers.authorization, body: JSON.parse(init.body) });
      return new Response('{}', { status: 200 });
    },
  });
  assert.equal(sent.sent.length, 1);
  assert.equal(calls[0].url, 'https://bastropia.com/api/push/send');
  assert.equal(calls[0].authorization, 'Bearer test-token');
  assert.equal(calls[0].body.id, 'news:fresh');
  assert.equal(calls[0].body.url, '/news/fresh');
});

test('the news directory loads when it is passed as a file URL', () => {
  const stories = loadNewsStories(new URL('../src/content/news/', import.meta.url));
  assert.ok(stories.length > 10);
  assert.ok(stories.every((story) => story.slug && story.title && Number.isFinite(story.pubDate)));
});

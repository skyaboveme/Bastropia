import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { extractRoads, relatedStories, type StoryRef } from './relatedStories.ts';

const day = (iso: string) => new Date(iso);

function story(partial: Partial<StoryRef> & Pick<StoryRef, 'id' | 'place' | 'pubDate'>): StoryRef {
  return {
    title: partial.title ?? partial.id,
    description: partial.description ?? '',
    tags: partial.tags,
    ...partial,
  };
}

const desk: StoryRef[] = [
  story({ id: 'current', place: 'Bastrop', pubDate: day('2026-11-21T12:00:00Z'), tags: ['music', 'downtown'] }),
  story({ id: 'same-place-new', place: 'Bastrop', pubDate: day('2026-11-20T12:00:00Z'), tags: ['roads'] }),
  story({ id: 'same-place-old', place: 'bastrop', pubDate: day('2026-11-01T12:00:00Z') }),
  story({ id: 'tagged', place: 'Elgin', pubDate: day('2026-11-18T12:00:00Z'), tags: ['Music'] }),
  story({ id: 'both', place: 'Bastrop', pubDate: day('2026-11-19T12:00:00Z'), tags: ['downtown'] }),
  story({ id: 'recent-other', place: 'Smithville', pubDate: day('2026-11-21T18:00:00Z') }),
  story({ id: 'older-other', place: 'Paige', pubDate: day('2026-10-02T12:00:00Z') }),
];

test('the story being read is left out', () => {
  const picked = relatedStories('current', desk);
  assert.equal(picked.some((item) => item.id === 'current'), false);
});

test('same place and shared tags outrank a newer story from another town', () => {
  const ids = relatedStories('current', desk).map((item) => item.id);
  assert.deepEqual(ids.slice(0, 3), ['both', 'tagged', 'same-place-new']);
  assert.equal(ids.includes('recent-other'), false);
});

test('a place match is case-insensitive and a tag match fills the last slot by date', () => {
  const thin = desk.filter((item) => item.id !== 'both' && item.id !== 'tagged' && item.id !== 'same-place-new');
  const ids = relatedStories('current', thin).map((item) => item.id);
  assert.equal(ids[0], 'same-place-old');
  assert.equal(ids[1], 'recent-other');
  assert.equal(ids.length, 3);
});

test('with no place or tag in common, the newest other stories are used', () => {
  const solo = story({ id: 'only', place: 'McDade', pubDate: day('2026-11-21T12:00:00Z') });
  const ids = relatedStories('only', [solo, ...desk.filter((item) => item.id !== 'current')]).map((item) => item.id);
  assert.deepEqual(ids, ['recent-other', 'same-place-new', 'both', 'tagged']);
});

test('a missing current id still returns the newest stories', () => {
  const ids = relatedStories('missing', desk, 2).map((item) => item.id);
  assert.deepEqual(ids, ['recent-other', 'current']);
});

test('empty tags do not count as a match', () => {
  const stories = [
    story({ id: 'current', place: 'Elgin', pubDate: day('2026-11-21T12:00:00Z'), tags: [' ', ''] }),
    story({ id: 'blank', place: 'Bastrop', pubDate: day('2026-11-20T12:00:00Z'), tags: [''] }),
    story({ id: 'newer', place: 'Smithville', pubDate: day('2026-11-21T15:00:00Z') }),
  ];
  assert.deepEqual(
    relatedStories('current', stories).map((item) => item.id),
    ['newer', 'blank'],
  );
});

test('road names in titles, slugs, and hashtags normalize to the same corridor', () => {
  assert.deepEqual([...extractRoads('SH 71 overpass')].sort(), ['SH 71']);
  assert.deepEqual([...extractRoads('sh-71-bastrop')].sort(), ['SH 71']);
  assert.deepEqual([...extractRoads('#SH71')].sort(), ['SH 71']);
  assert.deepEqual([...extractRoads('FM 1209 and Loop 150')].sort(), ['FM 1209', 'LOOP 150']);
  assert.deepEqual([...extractRoads('SL-230')].sort(), ['LOOP 230']);
});

function parseNewsFile(file: string, raw: string): StoryRef {
  const fm = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const front = fm?.[1] ?? '';
  const body = fm?.[2] ?? raw;
  const field = (name: string) => {
    const match = front.match(new RegExp(`^${name}:\\s*(?:"([^"]*)"|'([^']*)'|(.+))$`, 'm'));
    return (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').trim();
  };
  const list = (name: string) => {
    const block = front.match(new RegExp(`^${name}:\\n((?:  - .+\\n?)*)`, 'm'));
    if (!block) return [] as string[];
    return [...block[1].matchAll(/- "?([^"\n]+)"?/g)].map((item) => item[1].trim());
  };
  return {
    id: file.replace(/\.(md|mdx)$/, ''),
    title: field('title'),
    description: field('description'),
    place: field('place') || 'Bastrop County',
    pubDate: new Date(field('pubDate') || '2026-01-01'),
    tags: list('tags'),
    thread: field('thread'),
    relatedThreads: list('relatedThreads'),
    body,
    image: field('image'),
    imageAlt: field('imageAlt'),
  };
}

function loadNewsStories() {
  const dir = new URL('../content/news/', import.meta.url);
  return readdirSync(dir)
    .filter((name) => name.endsWith('.md') || name.endsWith('.mdx'))
    .map((name) => parseNewsFile(name, readFileSync(join(dir.pathname, name), 'utf8')));
}

test('a Bastropia Daily story prefers other Daily briefings', () => {
  const stories = loadNewsStories();
  const currentId = 'bastropia-daily-2026-12-29';
  const picked = relatedStories(currentId, stories, 5);
  assert.equal(picked.length, 5);
  assert.equal(picked.some((item) => item.id === currentId), false);
  const daily = picked.filter((item) => item.id.startsWith('bastropia-daily-'));
  assert.ok(daily.length >= 3, `expected Daily series neighbors, got ${picked.map((item) => item.id).join(', ')}`);
});

test('a This Day history story prefers other This Day stories', () => {
  const stories = loadNewsStories();
  const currentId = 'this-day-in-bastrop-county-history-dec-29-2026';
  const picked = relatedStories(currentId, stories, 5);
  assert.equal(picked.length, 5);
  assert.equal(picked.some((item) => item.id === currentId), false);
  const series = picked.filter((item) => item.id.startsWith('this-day-in-bastrop-county-history-'));
  assert.ok(series.length >= 3, `expected This Day series neighbors, got ${picked.map((item) => item.id).join(', ')}`);
});

test('the SH 71 overpass story picks road stories instead of a gala or TCEQ permits', () => {
  const stories = loadNewsStories();
  const currentId = 'sh-71-bastrop-county-overpasses-pope-bend-bids-tucker-hill-fm-1209-dec-21-2026';
  const picked = relatedStories(currentId, stories, 3);
  assert.equal(picked.length, 3);
  assert.equal(picked.some((item) => item.id === currentId), false);
  const ids = picked.map((item) => item.id);
  assert.equal(ids.includes('starlight-and-spurs-new-years-eve-gala-bastrop-county-cares-dec-31-2026'), false);
  assert.equal(ids.includes('tceq-resumes-data-center-permits-what-it-means-for-cedar-creek'), false);
  for (const item of picked) {
    const blob = `${item.id} ${item.title} ${item.description} ${item.body ?? ''}`.toLowerCase();
    assert.match(blob, /sh\s*-?\s*71|sh\s*-?\s*95|fm\s*-?\s*1209|fm\s*-?\s*969|highway|overpass|txdot|road/);
    assert.equal(item.id.startsWith('bastropia-daily-'), false);
  }
});

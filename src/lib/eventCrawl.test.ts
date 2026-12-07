import assert from 'node:assert/strict';
import test from 'node:test';
import type { CollectionEntry } from 'astro:content';
import { eventCrawlMap } from './eventCrawl.ts';

const now = new Date('2026-12-07T18:00:00Z');

function event(id: string, data: Partial<CollectionEntry<'events'>['data']> = {}): CollectionEntry<'events'> {
  return {
    id,
    collection: 'events',
    data: {
      title: 'Sample night',
      summary: 'A one-night show with a full description of what happens on stage.',
      start: new Date('2026-12-12T00:00:00Z'),
      schedule: 'timed',
      city: 'Bastrop',
      venue: 'Main Street',
      category: 'music',
      cost: 'Free',
      tier: 'community',
      ...data,
    },
  } as CollectionEntry<'events'>;
}

test('a past event and a weekly worship series stay out of the sitemap', () => {
  const map = eventCrawlMap(
    [
      event('past-show', { start: new Date('2026-11-01T00:00:00Z') }),
      event('worship-a', { title: 'Sunday Worship', start: new Date('2026-12-13T15:00:00Z'), venue: 'First Church' }),
      event('worship-b', { title: 'Sunday Worship', start: new Date('2026-12-20T15:00:00Z'), venue: 'First Church' }),
      event('yoga-a', {
        title: 'Slow flow yoga',
        start: new Date('2026-12-10T00:00:00Z'),
        venue: 'Elgin Recreation Center',
      }),
      event('festival', { title: 'Lost Pines parade', summary: 'The lighted parade runs down Main Street after dark with bands and floats.' }),
    ],
    now,
  );
  assert.equal(map.get('past-show')?.indexable, false);
  assert.equal(map.get('past-show')?.reason, 'past');
  assert.equal(map.get('worship-a')?.canonicalPath, '/churches');
  assert.equal(map.get('worship-b')?.noindex, true);
  assert.equal(map.get('yoga-a')?.reason, 'class');
  assert.equal(map.get('yoga-a')?.canonicalPath, '/events');
  assert.equal(map.get('festival')?.indexable, true);
  assert.equal(map.get('festival')?.path, '/events/festival');
});

test('repeat dates canonicalize to the next upcoming instance', () => {
  const map = eventCrawlMap(
    [
      event('show-1', { title: 'Annie', start: new Date('2026-12-11T00:00:00Z') }),
      event('show-2', { title: 'Annie', start: new Date('2026-12-12T00:00:00Z') }),
      event('show-old', { title: 'Annie', start: new Date('2026-11-01T00:00:00Z') }),
    ],
    now,
  );
  assert.equal(map.get('show-1')?.indexable, true);
  assert.equal(map.get('show-2')?.indexable, false);
  assert.equal(map.get('show-2')?.reason, 'repeat');
  assert.equal(map.get('show-2')?.canonicalPath, '/events/show-1');
  assert.equal(map.get('show-old')?.canonicalPath, '/events/show-1');
  assert.equal(map.get('show-old')?.noindex, true);
});

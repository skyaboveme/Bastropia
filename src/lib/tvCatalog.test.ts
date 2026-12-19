import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildCatalog,
  catalogFromDaily,
  catalogVersion,
  isCatalogFresh,
  isTvCatalog,
  parseLengthSeconds,
  selectCatalogEntries,
} from './tvCatalog.ts';

const entry = (id: string, published: string, extra: Partial<{ title: string; link: string }> = {}) => ({
  videoId: id.padEnd(11, 'x'),
  title: extra.title ?? `Title ${id}`,
  published,
  link: extra.link ?? `https://www.youtube.com/watch?v=${id.padEnd(11, 'x')}`,
});

test('reads lengthSeconds from a watch page', () => {
  assert.equal(parseLengthSeconds('..."videoDetails":{"videoId":"x","lengthSeconds":"312","k":1}'), 312);
  assert.equal(parseLengthSeconds('"lengthSeconds":"0"'), null);
  assert.equal(parseLengthSeconds('"lengthSeconds":"999999"'), null);
  assert.equal(parseLengthSeconds('<html></html>'), null);
});

test('catalog drops Shorts and duplicates, sorts newest first, and is bounded', () => {
  const entries = [
    entry('old', '2026-12-01T00:00:00Z'),
    entry('short', '2026-12-18T00:00:00Z', { link: 'https://www.youtube.com/shorts/shortxxxxxx' }),
    entry('tagged', '2026-12-17T00:00:00Z', { title: 'Clip #Shorts' }),
    entry('new', '2026-12-16T00:00:00Z'),
    entry('new', '2026-12-16T00:00:00Z'),
    entry('mid', '2026-12-10T00:00:00Z'),
  ];
  assert.deepEqual(selectCatalogEntries(entries).map((e) => e.title), ['Title new', 'Title mid', 'Title old']);
  assert.equal(selectCatalogEntries(entries, 2).length, 2);
});

test('unknown lengths use the fixed default and are flagged', () => {
  const entries = [entry('a', '2026-12-02T00:00:00Z'), entry('b', '2026-12-01T00:00:00Z')];
  const catalog = buildCatalog(entries, new Map([[entries[0].videoId, 240]]), '2026-12-19T00:00:00Z');
  assert.deepEqual(catalog.videos.map((v) => [v.durationSeconds, v.durationKnown]), [[240, true], [180, false]]);
  assert.ok(isTvCatalog(catalog));
});

test('version changes only when ids or durations change', () => {
  const a = [{ videoId: 'aaaaaaaaaaa', durationSeconds: 100 }];
  assert.equal(catalogVersion(a), catalogVersion([{ ...a[0] }]));
  assert.notEqual(catalogVersion(a), catalogVersion([{ ...a[0], durationSeconds: 101 }]));
});

test('freshness window and validation', () => {
  const catalog = buildCatalog([entry('a', '2026-12-02T00:00:00Z')], new Map(), '2026-12-19T12:00:00Z');
  assert.ok(isCatalogFresh(catalog, Date.parse('2026-12-19T12:10:00Z')));
  assert.ok(!isCatalogFresh(catalog, Date.parse('2026-12-19T12:30:00Z')));
  assert.ok(!isTvCatalog({ ...catalog, videos: [{ videoId: 'bad' }] }));
  assert.ok(!isTvCatalog(null));
});

test('daily edition makes a one-video fallback', () => {
  assert.equal(catalogFromDaily(null, new Map(), 'x'), null);
  const c = catalogFromDaily({ videoId: 'abcdefghijk', title: 'Daily', published: '2026-12-18T00:00:00Z' }, new Map(), 'x')!;
  assert.equal(c.videos.length, 1);
  assert.equal(c.videos[0].videoId, 'abcdefghijk');
});

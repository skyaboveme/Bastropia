import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  buildCatalog,
  buildCatalogDetailed,
  catalogVersion,
  centralDay,
  dedupeHosted,
  hostedToVideo,
  isCatalogFresh,
  isTvCatalog,
  knownLengthsFrom,
  parseClockText,
  parseLengthSeconds,
  parsePlaylistPage,
  toClientVideo,
} from './tvCatalog.ts';
import { TV_HOSTED_VIDEOS } from '../data/tvHostedVideos.ts';
import { buildSlots, scheduleAt, upNext } from './tvSchedule.ts';

const seedFile = JSON.parse(readFileSync(new URL('../data/tvYoutubeSeed.json', import.meta.url), 'utf8'));
const SEED = seedFile.videos;
const CHECKED = '2026-12-19T12:00:00Z';

const id = (s: string) => s.padEnd(11, 'x');
const seedVideo = (s: string, published: string, extra: Record<string, unknown> = {}) => ({
  videoId: id(s),
  title: `Title ${s}`,
  published,
  durationSeconds: 100,
  isShort: false,
  ...extra,
});
const entry = (s: string, published: string, extra: Partial<{ title: string; link: string }> = {}) => ({
  videoId: id(s),
  title: extra.title ?? `Title ${s}`,
  published,
  link: extra.link ?? `https://www.youtube.com/watch?v=${id(s)}`,
});

test('reads lengthSeconds from a watch page', () => {
  assert.equal(parseLengthSeconds('..."videoDetails":{"videoId":"x","lengthSeconds":"312","k":1}'), 312);
  assert.equal(parseLengthSeconds('"lengthSeconds":"0"'), null);
  assert.equal(parseLengthSeconds('"lengthSeconds":"999999"'), null);
  assert.equal(parseLengthSeconds('<html></html>'), null);
});

test('real seed plus hosted manifest gives 60 YouTube and 14 MP4 items', () => {
  assert.equal(SEED.length, 60);
  assert.equal(SEED.filter((v: { isShort: boolean }) => v.isShort).length, 25);
  const { catalog, counts } = buildCatalogDetailed({ seed: SEED, hosted: TV_HOSTED_VIDEOS, checkedAt: CHECKED });
  assert.deepEqual(counts, { youtube: 60, mp4: 14, hostedSkipped: 0, feedOnly: 0, playlistOnly: 0 });
  assert.equal(catalog.videos.length, 74);
  assert.ok(isTvCatalog(catalog));
  assert.equal(new Set(catalog.videos.map((v) => v.videoId)).size, 74);
  assert.ok(catalog.videos.every((v) => v.durationKnown));
});

test('Shorts are included and flagged', () => {
  const { videos } = buildCatalog({ seed: SEED, hosted: [], checkedAt: CHECKED });
  assert.equal(videos.filter((v) => v.short).length, 25);
  assert.ok(videos.some((v) => v.short && v.title.includes('#Shorts')));
});

test('order is newest first across sources and stable on ties', () => {
  const { videos } = buildCatalog({ seed: SEED, hosted: TV_HOSTED_VIDEOS, checkedAt: CHECKED });
  for (let i = 1; i < videos.length; i += 1) assert.ok(Date.parse(videos[i - 1].published) >= Date.parse(videos[i].published));
  assert.ok(videos.some((v) => v.source === 'mp4') && videos.some((v) => v.source === 'youtube'));
  const tie = buildCatalog({
    seed: [seedVideo('b', '2026-12-01T00:00:00Z'), seedVideo('a', '2026-12-01T00:00:00Z')],
    hosted: [],
    checkedAt: CHECKED,
  });
  assert.deepEqual(tie.videos.map((v) => v.videoId), [id('a'), id('b')]);
});

test('RSS merges on top of the seed and dedupes by videoId', () => {
  const seed = [seedVideo('old', '2026-12-01T00:00:00Z', { durationSeconds: 77 })];
  const feed = [
    entry('old', '2026-12-01T00:00:00Z', { title: 'Retitled' }),
    entry('new', '2026-12-18T00:00:00Z'),
    entry('new', '2026-12-18T00:00:00Z'),
    entry('newshort', '2026-12-18T01:00:00Z', { title: 'Clip #Shorts' }),
    entry('shortlink', '2026-12-17T01:00:00Z', { link: 'https://www.youtube.com/shorts/shortlinkxx' }),
  ];
  const { catalog, counts } = buildCatalogDetailed({ seed, hosted: [], feed, checkedAt: CHECKED });
  assert.equal(counts.feedOnly, 3);
  assert.deepEqual(catalog.videos.map((v) => v.videoId), [id('newshort'), id('new'), id('shortlink'), id('old')]);
  const byId = new Map(catalog.videos.map((v) => [v.videoId, v]));
  // Seeded entries keep their seeded length and title.
  assert.equal(byId.get(id('old'))!.durationSeconds, 77);
  assert.equal(byId.get(id('old'))!.title, 'Title old');
  // New ones use fixed defaults until the length is read; Shorts default shorter.
  assert.deepEqual([byId.get(id('new'))!.durationSeconds, byId.get(id('new'))!.durationKnown, byId.get(id('new'))!.short], [180, false, false]);
  assert.deepEqual([byId.get(id('newshort'))!.durationSeconds, byId.get(id('newshort'))!.short], [35, true]);
  assert.equal(byId.get(id('shortlink'))!.short, true);
  // A length read later is used.
  const later = buildCatalog({ seed, hosted: [], feed, known: new Map([[id('new'), 240]]), checkedAt: CHECKED });
  assert.deepEqual(later.videos.find((v) => v.videoId === id('new'))!.durationSeconds, 240);
  assert.notEqual(later.version, catalog.version);
});

test('playlist page adds videos RSS missed, using page lengths', () => {
  const playlist = [
    { videoId: id('inseed'), title: 'In seed', durationSeconds: 5 },
    { videoId: id('plnew'), title: 'Playlist only', durationSeconds: 125 },
    { videoId: id('plshort'), title: 'Tiny', durationSeconds: 30 },
  ];
  const { catalog, counts } = buildCatalogDetailed({
    seed: [seedVideo('inseed', '2026-12-01T00:00:00Z')],
    hosted: [],
    playlist,
    checkedAt: CHECKED,
  });
  assert.equal(counts.playlistOnly, 2);
  const byId = new Map(catalog.videos.map((v) => [v.videoId, v]));
  assert.equal(byId.get(id('inseed'))!.durationSeconds, 100);
  assert.deepEqual([byId.get(id('plnew'))!.durationSeconds, byId.get(id('plnew'))!.short, byId.get(id('plnew'))!.published], [125, false, CHECKED]);
  assert.equal(byId.get(id('plshort'))!.short, true);
});

test('a previous snapshot keeps its videos and dates', () => {
  const first = buildCatalog({ seed: [], hosted: [], playlist: [{ videoId: id('stamp'), title: 'T', durationSeconds: 90 }], checkedAt: '2026-12-18T00:00:00Z' });
  const second = buildCatalog({ seed: [], hosted: [], previous: first, checkedAt: CHECKED });
  assert.equal(second.videos[0].published, '2026-12-18T00:00:00Z');
  assert.equal(second.videos[0].durationSeconds, 90);
});

test('hosted MP4s: shape, poster, and cross-source dedupe by date, kind and title', () => {
  const full = TV_HOSTED_VIDEOS.find((h) => h.file === 'bastropia-daily-2026-11-30.mp4')!;
  const item = hostedToVideo(full);
  assert.deepEqual(
    [item.source, item.src, item.short, item.durationSeconds, item.published, item.poster],
    ['mp4', '/media/bastropia-daily-2026-11-30.mp4', false, 84, '2026-11-30T06:00:00-06:00', '/media/bastropia-daily-2026-11-30-poster.jpg'],
  );
  assert.equal(hostedToVideo(TV_HOSTED_VIDEOS.find((h) => h.short)!).poster, undefined);
  assert.ok(!TV_HOSTED_VIDEOS.some((h) => h.file === 'bastropia-daily-2026-11-10.mp4'));

  const yt = (title: string, short: boolean, published: string) => ({
    source: 'youtube' as const, videoId: id(title.slice(0, 5)), title, published, durationSeconds: 90, durationKnown: true, short,
  });
  const hosted = [item, hostedToVideo(TV_HOSTED_VIDEOS.find((h) => h.file === 'bastropia-daily-2026-12-13-short.mp4')!)];
  // Same day + kind + title on YouTube: the MP4 is dropped, the YouTube copy wins.
  const dup = dedupeHosted(hosted, [yt('Bastropia Daily | Monday, Nov. 30, 2026', false, '2026-11-30T07:10:00-06:00')]);
  assert.deepEqual(dup.skipped.map((v) => v.src), ['/media/bastropia-daily-2026-11-30.mp4']);
  assert.equal(dup.kept.length, 1);
  // Same day and kind but a different title (the real Dec. 13 Short), or same title as a Short: both stay.
  const keep = dedupeHosted(hosted, [
    yt('Week Ahead in Bastrop County | Dec. 14–20, 2026 #Shorts', true, '2026-12-13T09:00:00-06:00'),
    yt('Bastropia Daily | Monday, Nov. 30, 2026', true, '2026-11-30T07:00:00-06:00'),
  ]);
  assert.equal(keep.skipped.length, 0);
  assert.equal(centralDay('2026-12-01T03:00:00Z'), '2026-11-30');
  // Wired into the build.
  const built = buildCatalogDetailed({
    seed: [seedVideo('daily', '2026-11-30T07:00:00-06:00', { title: 'Bastropia Daily | Monday, Nov. 30, 2026' })],
    hosted: [full],
    checkedAt: CHECKED,
  });
  assert.deepEqual([built.counts.youtube, built.counts.mp4, built.counts.hostedSkipped], [1, 0, 1]);
});

test('old-shape snapshots are rejected but their durations are reused', () => {
  const old = {
    version: 'abc',
    checkedAt: CHECKED,
    videos: [
      { videoId: id('a'), title: 'A', published: '2026-12-01T00:00:00Z', durationSeconds: 222, durationKnown: true },
      { videoId: id('b'), title: 'B', published: '2026-12-01T00:00:00Z', durationSeconds: 180, durationKnown: false },
    ],
  };
  assert.equal(isTvCatalog(old), false);
  assert.deepEqual([...knownLengthsFrom(old)], [[id('a'), 222]]);
  assert.deepEqual([...knownLengthsFrom('junk')], []);
  assert.deepEqual([...knownLengthsFrom({ videos: [null, 3, { videoId: 'bad', durationKnown: true, durationSeconds: 5 }] })], []);
  const rebuilt = buildCatalog({ seed: [], hosted: [], feed: [entry('a', '2026-12-01T00:00:00Z')], known: knownLengthsFrom(old), checkedAt: CHECKED });
  assert.equal(rebuilt.videos[0].durationSeconds, 222);
  assert.ok(isTvCatalog(rebuilt));
});

test('version changes only when ids or durations change', () => {
  const a = [{ videoId: 'aaaaaaaaaaa', durationSeconds: 100 }];
  assert.equal(catalogVersion(a), catalogVersion([{ ...a[0] }]));
  assert.notEqual(catalogVersion(a), catalogVersion([{ ...a[0], durationSeconds: 101 }]));
});

test('freshness window and validation', () => {
  const catalog = buildCatalog({ seed: SEED, hosted: TV_HOSTED_VIDEOS, checkedAt: CHECKED });
  assert.ok(isCatalogFresh(catalog, Date.parse('2026-12-19T12:10:00Z')));
  assert.ok(!isCatalogFresh(catalog, Date.parse('2026-12-19T12:30:00Z')));
  assert.ok(!isTvCatalog({ ...catalog, videos: [{ videoId: 'bad' }] }));
  assert.ok(!isTvCatalog({ ...catalog, videos: [{ ...catalog.videos[0], source: 'mp4', src: 'https://evil.example/x.mp4' }] }));
  assert.ok(!isTvCatalog(null));
});

test('playlist page parser reads lockup rows and older renderer rows', () => {
  const data = {
    contents: [
      { lockupViewModel: { contentId: 'abcdefghijk', contentImage: { thumbnailViewModel: { overlays: [{ thumbnailBottomOverlayViewModel: { badges: [{ thumbnailBadgeViewModel: { text: '2:10' } }] } }] } }, metadata: { lockupMetadataViewModel: { title: { content: 'Lockup video' } } } } },
      { playlistVideoRenderer: { videoId: 'bcdefghijkl', title: { runs: [{ text: 'Old ' }, { text: 'style' }] }, lengthText: { simpleText: '1:02:05' } } },
      { lockupViewModel: { contentId: 'abcdefghijk', metadata: { lockupMetadataViewModel: { title: { content: 'dupe' } } } } },
      { lockupViewModel: { contentId: 'short', metadata: { lockupMetadataViewModel: { title: { content: 'bad id' } } } } },
    ],
  };
  const html = `<script>var ytInitialData = ${JSON.stringify(data)};</script>`;
  assert.deepEqual(parsePlaylistPage(html), [
    { videoId: 'abcdefghijk', title: 'Lockup video', durationSeconds: 130 },
    { videoId: 'bcdefghijkl', title: 'Old style', durationSeconds: 3725 },
  ]);
  assert.deepEqual(parsePlaylistPage('<html>nothing</html>'), []);
  assert.deepEqual(parsePlaylistPage('var ytInitialData = {oops;</script>'), []);
  assert.equal(parseClockText('0:34'), 34);
  assert.equal(parseClockText('LIVE'), null);
});

test('mixed YouTube and MP4 videos schedule together with bumpers', () => {
  const { videos } = buildCatalog({ seed: SEED, hosted: TV_HOSTED_VIDEOS, checkedAt: CHECKED });
  const slots = buildSlots(videos);
  assert.equal(slots.filter((s) => s.type === 'video').length, 74);
  assert.equal(new Set(slots.map((s) => s.id)).size, slots.length);
  const total = slots.reduce((n, s) => n + s.durationSeconds, 0);
  // Walk the whole cycle: each video slot is reached with the right source and a zero offset at its start.
  let at = 0;
  let mp4Slots = 0;
  for (const slot of slots) {
    const now = scheduleAt(slots, 1_800_000_000_000 - (1_800_000_000_000 % (total * 1000)) + at * 1000)!;
    assert.equal(now.slot.id, slot.id);
    assert.equal(now.offsetMs, 0);
    if (slot.type === 'video' && slot.video.source === 'mp4') mp4Slots += 1;
    at += slot.durationSeconds;
  }
  assert.equal(mp4Slots, 14);
  const queue = upNext(slots, 1_800_000_000_000, 5);
  assert.equal(queue.length, 5);
  assert.deepEqual(toClientVideo(videos.find((v) => v.source === 'mp4' && !v.short)!).src?.startsWith('/media/'), true);
});

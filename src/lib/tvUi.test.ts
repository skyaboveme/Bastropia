import assert from 'node:assert/strict';
import { test } from 'node:test';
import schedule from '../data/tv-schedule.json' with { type: 'json' };
import rawCatalog from '../data/tv-catalog.json' with { type: 'json' };
import { channelPlaylist } from './tvChannels.ts';
import { councilPlaylist } from './tvCityCouncil.ts';
import { centralWallToEpoch, createGrid, resolveLocalPool, slimCatalog, type GridVideo, type TvScheduleFile } from './tvGrid.ts';
import { todayNewsVideos, type NewsVideo } from './tvNews.ts';
import {
  GUIDE_SLOT_MINUTES,
  LIBRARY_FILTERS,
  TV_TABS,
  buildGuideRows,
  calendarDayBounds,
  filterLibrary,
  guideSlots,
  isTvTab,
  jumpToNowScrollLeft,
  libraryCatalog,
  libraryThumbFrame,
  liveGuideBlocks,
  nowPlayheadPct,
  parseTvTab,
  tvTabHref,
} from './tvUi.ts';

const sched = schedule as unknown as TvScheduleFile;
const catalog = slimCatalog(rawCatalog as never);
const central = (key: string, h: number, m = 0) => centralWallToEpoch(key, h, m);

const news: NewsVideo[] = [
  { source: 'youtube', videoId: 'dailyxxxxxxx', title: 'Bastropia Daily | Monday', durationSeconds: 120, published: '2026-12-21T06:30:00-06:00' },
  { source: 'youtube', videoId: 'olddailyxxxx', title: 'Bastropia Daily | Sunday', durationSeconds: 118, published: '2026-12-20T06:30:00-06:00' },
  {
    source: 'mp4',
    videoId: 'story:spacex-garage',
    title: 'SpaceX garage reel',
    durationSeconds: 44,
    short: true,
    vertical: true,
    story: true,
    published: '2026-12-20T06:30:00-06:00',
    src: 'https://media.bastropia.com/shows/story-videos/spacex-garage-reel.mp4',
    poster: 'https://media.bastropia.com/posters/story-videos/spacex-garage.jpg',
    href: '/news/spacex-garage',
  },
];

const pool = resolveLocalPool(news);
const grid = createGrid(sched, catalog, pool);
const movies = channelPlaylist('movies', { news, catalog });
const classics = channelPlaylist('classics', { news, catalog });
const council = councilPlaylist();
const now = central('2026-12-21', 19, 15);

test('Live, Guide and Library are the only /tv tabs', () => {
  assert.deepEqual([...TV_TABS], ['live', 'guide', 'library']);
  assert.equal(isTvTab('guide'), true);
  assert.equal(isTvTab('news'), false);
});

test('tab routing prefers ?tab=, then the hash, and defaults to Live', () => {
  assert.equal(parseTvTab('', ''), 'live');
  assert.equal(parseTvTab('?tab=guide', ''), 'guide');
  assert.equal(parseTvTab('', '#library'), 'library');
  assert.equal(parseTvTab('?tab=live', '#guide'), 'live');
  assert.equal(parseTvTab('?tab=nope', '#library'), 'library');
  assert.equal(parseTvTab('?foo=1', '#stories'), 'live');
  assert.equal(tvTabHref('guide'), '/tv?tab=guide#guide');
});

test('Guide slots cover the Central calendar day in 30-minute columns', () => {
  const { startMs, endMs, dateKey } = calendarDayBounds(now);
  assert.equal(dateKey, '2026-12-21');
  const slots = guideSlots(startMs, endMs);
  assert.equal(GUIDE_SLOT_MINUTES, 30);
  assert.equal(slots[0].label, '12 AM');
  assert.equal(slots[1].label, '12:30 AM');
  assert.equal(slots.at(-1)?.label, '11:30 PM');
  assert.equal(slots.length, 48);
  assert.equal(slots[0].leftPct, 0);
});

test('NOW playhead sits on the current Central Time and Jump to Now scrolls toward it', () => {
  const { startMs, endMs } = calendarDayBounds(now);
  const pct = nowPlayheadPct(now, startMs, endMs);
  assert.ok(pct > 79 && pct < 81, `7:15 PM should be near 80.2%, got ${pct}`);
  assert.equal(nowPlayheadPct(startMs, startMs, endMs), 0);
  const scroll = jumpToNowScrollLeft(2000, 1280, 168);
  assert.ok(scroll > 1600 && scroll < 1900);
  assert.equal(jumpToNowScrollLeft(10, 1280, 168), 0);
});

test('live Guide row uses the shared-clock programs and marks the on-now block', () => {
  const blocks = liveGuideBlocks(grid, now);
  assert.ok(blocks.length > 8);
  const current = blocks.find((b) => b.isNow);
  assert.ok(current);
  assert.equal(current!.live, true);
  assert.equal(current!.onDemand, false);
  assert.ok(current!.title.length > 0);
  assert.ok(now >= current!.startMs && now < current!.endMs);
  assert.ok(blocks.every((b) => b.leftPct >= 0 && b.widthPct > 0 && b.leftPct + b.widthPct <= 100.01));
});

test('Guide rows label the live channel separately from on-demand picks, and council stays off live', () => {
  const rows = buildGuideRows(grid, now, { movies, classics, news, stories: news, council });
  assert.deepEqual(
    rows.map((r) => [r.id, r.kind]),
    [
      ['live', 'live'],
      ['movies', 'ondemand'],
      ['classics', 'ondemand'],
      ['news', 'ondemand'],
      ['stories', 'ondemand'],
      ['council', 'ondemand'],
    ],
  );
  assert.equal(rows[0].label, 'Bastropia 24/7 Live');
  assert.match(rows[0].note, /Shared-clock/);
  assert.match(rows[5].note, /not on the live loop/);
  assert.ok(rows[1].blocks.every((b) => b.onDemand && b.videoId));
  assert.ok(rows[5].blocks.every((b) => b.onDemand && !b.live));
  const today = todayNewsVideos(news, now);
  assert.equal(today.length, 1);
  assert.equal(rows[3].blocks.length, 1);
  assert.equal(rows[3].blocks[0].videoId, 'dailyxxxxxxx');
});

test('Library catalog keeps today news, newest stories, posters, and council meetings', () => {
  const items = libraryCatalog({ movies, classics, news, stories: news, council }, now);
  assert.ok(items.some((i) => i.kind === 'news' && i.videoId === 'dailyxxxxxxx'));
  assert.ok(!items.some((i) => i.kind === 'news' && i.videoId === 'olddailyxxxx'));
  assert.ok(items.some((i) => i.kind === 'stories' && i.vertical && i.href === '/news/spacex-garage'));
  assert.ok(items.some((i) => i.kind === 'movies' && i.poster?.includes('/posters/classic-movies/')));
  assert.ok(items.some((i) => i.kind === 'classics' && i.poster));
  assert.equal(items.filter((i) => i.kind === 'council').length, 32);
  assert.deepEqual([...LIBRARY_FILTERS], ['all', 'news', 'stories', 'movies', 'classics', 'council']);
});

test('Library filters, city sub-filters and search narrow the catalog', () => {
  const items = libraryCatalog({ movies, classics, news, stories: news, council }, now);
  assert.equal(filterLibrary(items, { filter: 'movies' }).every((i) => i.kind === 'movies'), true);
  assert.ok(filterLibrary(items, { filter: 'movies' }).some((i) => /Detour/.test(i.title)));
  const elgin = filterLibrary(items, { filter: 'council', councilCity: 'Elgin' });
  assert.ok(elgin.length > 0);
  assert.ok(elgin.every((i) => i.city === 'Elgin'));
  const found = filterLibrary(items, { query: 'girl friday' });
  assert.equal(found.length, 1);
  assert.match(found[0].title, /His Girl Friday/);
  const story = filterLibrary(items, { filter: 'stories', query: 'spacex' });
  assert.equal(story.length, 1);
  assert.equal(filterLibrary(items, { query: 'no-such-title-xyz' }).length, 0);
});

test('Library All uses a uniform thumbnail frame; Stories keeps portrait reels', () => {
  const items = libraryCatalog({ movies, classics, news, stories: news, council }, now);
  const story = items.find((i) => i.kind === 'stories')!;
  const movie = items.find((i) => i.kind === 'movies')!;
  const daily = items.find((i) => i.kind === 'news')!;
  assert.equal(libraryThumbFrame('all', story), 'uniform');
  assert.equal(libraryThumbFrame('all', movie), 'uniform');
  assert.equal(libraryThumbFrame('all', daily), 'uniform');
  assert.equal(libraryThumbFrame('stories', story), 'portrait');
  assert.equal(libraryThumbFrame('movies', movie), 'poster');
  assert.equal(libraryThumbFrame('news', daily), 'landscape');
});

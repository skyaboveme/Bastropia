import assert from 'node:assert/strict';
import { test } from 'node:test';
import schedule from '../data/tv-schedule.json' with { type: 'json' };
import rawCatalog from '../data/tv-catalog.json' with { type: 'json' };
import { centralWallToEpoch, createGrid, resolveLocalPool, slimCatalog, type GridVideo, type TvScheduleFile } from './tvGrid.ts';
import {
  NO_NEWS_TODAY,
  chicagoDateKey,
  filterTodayNews,
  isNewsVideo,
  isVerticalVideo,
  mergeStoryVideos,
  publishedStoryVideos,
  storyVideosFromNews,
  todayNewsVideos,
  upNextForPlayer,
  upNextWhen,
  youtubeIdFrom,
} from './tvNews.ts';

const sched = schedule as unknown as TvScheduleFile;
const catalog = slimCatalog(rawCatalog as never);
const central = (key: string, h: number, m = 0, s = 0) => centralWallToEpoch(key, h, m) + s * 1000;

const yt = (id: string, title: string, published: string, extra: Partial<GridVideo> = {}): GridVideo => ({
  source: 'youtube',
  videoId: id.padEnd(11, 'x').slice(0, 11),
  title,
  durationSeconds: extra.durationSeconds ?? 100,
  published,
  ...extra,
});

test('Chicago calendar date uses America/Chicago, including the midnight boundary', () => {
  assert.equal(chicagoDateKey(Date.UTC(2026, 11, 21, 5, 59, 59)), '2026-12-20'); // 11:59:59 p.m. CST
  assert.equal(chicagoDateKey(Date.UTC(2026, 11, 21, 6, 0, 0)), '2026-12-21'); // 12:00 a.m. CST
  assert.equal(chicagoDateKey(Date.UTC(2026, 6, 4, 4, 59, 59)), '2026-07-03'); // CDT
  assert.equal(chicagoDateKey(Date.UTC(2026, 6, 4, 5, 0, 0)), '2026-07-04');
});

test('Daily broadcasts and story videos count as news; classics do not', () => {
  assert.equal(isNewsVideo(yt('daily', 'Bastropia Daily | Monday, Dec. 21, 2026', '2026-12-21T06:30:00-06:00')), true);
  assert.equal(isNewsVideo(yt('evening', 'Evening Edition: TCEQ Deadline Tonight | Bastropia Daily', '2026-12-29T18:05:00-06:00')), true);
  assert.equal(isNewsVideo(yt('short', 'Bastropia Daily in 30 seconds | Dec. 21, 2026 #Shorts', '2026-12-21T06:40:00-06:00', { short: true })), true);
  assert.equal(isNewsVideo(yt('story', 'How Bastrop County Worships #Shorts', '2026-12-21T12:00:00-06:00', { short: true, story: true })), true);
  assert.equal(isNewsVideo(yt('week', 'Week Ahead in Bastrop County | Dec. 21–27, 2026 #Shorts', '2026-12-21T09:00:00-06:00', { short: true })), true);
  assert.equal(isNewsVideo({ source: 'mp4', videoId: 'r2:movie', title: 'Meet John Doe', durationSeconds: 7000, r2: true }), false);
});

test('today-only news keeps that Chicago day and drops yesterday, even after a UTC date change', () => {
  const videos = [
    yt('todayd', 'Bastropia Daily | Monday, Dec. 21, 2026', '2026-12-21T06:30:00-06:00'),
    yt('yday', 'Bastropia Daily | Sunday, Dec. 20, 2026', '2026-12-20T06:30:00-06:00'),
    yt('late', 'Late story | Bastropia Daily', '2026-12-21T04:30:00Z'), // 10:30 p.m. CT on Dec 20
    yt('early', 'After midnight story', '2026-12-21T06:10:00Z', { story: true }), // 12:10 a.m. CT on Dec 21
    { source: 'mp4' as const, videoId: 'r2:classic', title: 'Burns and Allen', durationSeconds: 1500, r2: true },
  ];
  const morning = filterTodayNews(videos, central('2026-12-21', 8));
  assert.deepEqual(
    morning.map((v) => v.videoId),
    ['todaydxxxxx', 'earlyxxxxxx', 'r2:classic'],
  );
  // 11:59 p.m. CT on Dec 20 still treats Dec 20 as today.
  const beforeMidnight = filterTodayNews(videos, Date.UTC(2026, 11, 21, 5, 59, 59));
  assert.ok(beforeMidnight.some((v) => v.title.includes('Dec. 20')));
  assert.ok(beforeMidnight.some((v) => v.title === 'Late story | Bastropia Daily'));
  assert.ok(!beforeMidnight.some((v) => v.title.includes('Monday, Dec. 21')));
  assert.ok(!beforeMidnight.some((v) => v.title === 'After midnight story'));
});

test('no news yet today yields an empty today list and a fallback note, while classics stay', () => {
  const videos = [
    yt('yday', 'Bastropia Daily | Sunday, Dec. 20, 2026', '2026-12-20T06:30:00-06:00'),
    yt('oldstory', 'Yesterday story', '2026-12-20T14:00:00-06:00', { story: true, short: true }),
    { source: 'mp4' as const, videoId: 'r2:classic', title: 'Dragnet', durationSeconds: 1500, r2: true },
  ];
  const now = central('2026-12-21', 7);
  assert.deepEqual(todayNewsVideos(videos, now), []);
  assert.equal(NO_NEWS_TODAY, "Today's news will appear here as stories and Bastropia Daily publish");
  const kept = filterTodayNews(videos, now);
  assert.deepEqual(kept.map((v) => v.videoId), ['r2:classic']);
  const pool = resolveLocalPool(kept);
  assert.equal(pool.daily, null);
  assert.deepEqual(pool.stories, []);
});

test('YouTube ids parse from watch, shorts, embed and bare ids', () => {
  assert.equal(youtubeIdFrom('qrhLhiW4k4c'), 'qrhLhiW4k4c');
  assert.equal(youtubeIdFrom('https://www.youtube.com/watch?v=qrhLhiW4k4c'), 'qrhLhiW4k4c');
  assert.equal(youtubeIdFrom('https://www.youtube.com/shorts/qrhLhiW4k4c'), 'qrhLhiW4k4c');
  assert.equal(youtubeIdFrom('https://youtu.be/qrhLhiW4k4c'), 'qrhLhiW4k4c');
  assert.equal(youtubeIdFrom('https://www.youtube-nocookie.com/embed/qrhLhiW4k4c'), 'qrhLhiW4k4c');
  assert.equal(youtubeIdFrom('not a video'), null);
});

test('vertical and Shorts story videos are detected from flags, titles and URLs', () => {
  assert.equal(isVerticalVideo({ short: true }), true);
  assert.equal(isVerticalVideo({ vertical: true }), true);
  assert.equal(isVerticalVideo({ title: 'Story clip #Shorts' }), true);
  assert.equal(isVerticalVideo({ href: 'https://www.youtube.com/shorts/qrhLhiW4k4c' }), true);
  assert.equal(isVerticalVideo({ title: 'Bastropia Daily | Monday', short: false }), false);
});

test('published story videos, including vertical Shorts, join the TV list and the story pool', () => {
  const catalogVideos: GridVideo[] = [
    yt('daily21', 'Bastropia Daily | Monday, Dec. 21, 2026', '2026-12-21T06:30:00-06:00'),
    yt('qrhLhiW4k4c', 'How Bastrop County Worships: 2020 Religion Census #Shorts', '2026-12-21T12:00:00-06:00', {
      short: true,
      durationSeconds: 57,
    }),
  ];
  const stories = storyVideosFromNews(
    [
      {
        id: 'religion-census',
        title: 'Faith map',
        pubDate: '2026-12-21T14:00:00-06:00',
        video: { youtube: 'qrhLhiW4k4c', vertical: true, title: 'How Bastrop County Worships' },
      },
      {
        id: 'new-short',
        title: 'A new vertical story',
        pubDate: '2026-12-21T15:00:00-06:00',
        video: { youtube: 'https://www.youtube.com/shorts/abcdefghijk', vertical: true },
      },
      {
        id: 'mp4-story',
        title: 'Hosted story clip',
        pubDate: '2026-12-21T16:00:00-06:00',
        video: { videoUrl: 'https://media.bastropia.com/shows/story-videos/story-2026-12-21-clip.mp4', vertical: true },
      },
      { id: 'no-video', title: 'Text only', pubDate: '2026-12-21T10:00:00-06:00' },
    ],
    catalogVideos,
  );
  assert.equal(stories.length, 3);
  assert.ok(stories.every((v) => v.story && v.short));
  assert.equal(stories.find((v) => v.videoId === 'qrhLhiW4k4c')!.href, '/news/religion-census');
  assert.equal(stories.find((v) => v.videoId === 'abcdefghijk')!.short, true);
  assert.equal(stories.find((v) => v.source === 'mp4')!.src, 'https://media.bastropia.com/shows/story-videos/story-2026-12-21-clip.mp4');

  const merged = mergeStoryVideos(catalogVideos, stories);
  assert.ok(merged.some((v) => v.videoId === 'abcdefghijk'));
  assert.equal(merged.filter((v) => v.videoId === 'qrhLhiW4k4c').length, 1);
  assert.equal(merged.find((v) => v.videoId === 'qrhLhiW4k4c')!.story, true);
  assert.equal(merged.find((v) => v.videoId === 'qrhLhiW4k4c')!.href, '/news/religion-census');

  const pool = resolveLocalPool(merged);
  assert.ok(pool.stories.some((v) => v.videoId === 'qrhLhiW4k4c' && v.short), 'vertical story Shorts belong in the story pool');
  assert.ok(pool.stories.some((v) => v.videoId === 'abcdefghijk'));
  assert.equal(pool.daily!.videoId, 'daily21xxxx');
});

test('hosted MP4 story videos keep exact durationSeconds and poster art', () => {
  const stories = storyVideosFromNews([
    {
      id: 'spacex-bastrop-60m-parking-garage-amenity-hub-fm-1209-dec-20-2026',
      title: 'SpaceX files $60M plan for 1.1 million-square-foot Bastrop garage',
      pubDate: '2026-12-20T06:30:00-06:00',
      video: {
        mp4: 'https://media.bastropia.com/shows/story-videos/spacex-garage-reel.mp4',
        poster: 'https://media.bastropia.com/posters/story-videos/spacex-garage.jpg',
        durationSeconds: 44,
        vertical: true,
      },
    },
    {
      id: 'small-towns-bastrop-county-rosanky-texas-guide',
      title: 'Small Towns of Bastrop County, Part 1: Rosanky',
      pubDate: '2026-12-12T15:30:00-06:00',
      video: {
        src: 'https://media.bastropia.com/shows/story-videos/rosanky-reel.mp4',
        poster: 'https://media.bastropia.com/posters/story-videos/rosanky.jpg',
        durationSeconds: 51,
        vertical: true,
      },
    },
  ]);
  const spacex = stories.find((v) => v.videoId === 'story:spacex-bastrop-60m-parking-garage-amenity-hub-fm-1209-dec-20-2026')!;
  const rosanky = stories.find((v) => v.videoId === 'story:small-towns-bastrop-county-rosanky-texas-guide')!;
  assert.equal(spacex.durationSeconds, 44);
  assert.equal(spacex.poster, 'https://media.bastropia.com/posters/story-videos/spacex-garage.jpg');
  assert.equal(spacex.src, 'https://media.bastropia.com/shows/story-videos/spacex-garage-reel.mp4');
  assert.equal(spacex.vertical, true);
  assert.equal(rosanky.durationSeconds, 51);
  assert.equal(rosanky.poster, 'https://media.bastropia.com/posters/story-videos/rosanky.jpg');
  assert.notEqual(spacex.durationSeconds, 35);
});

test('Today’s News keeps the Dec. 20 SpaceX reel on Dec. 20 and drops evergreen Small Towns guides', () => {
  const stories = storyVideosFromNews([
    {
      id: 'spacex-bastrop-60m-parking-garage-amenity-hub-fm-1209-dec-20-2026',
      title: 'SpaceX garage reel',
      pubDate: '2026-12-20T06:30:00-06:00',
      video: {
        mp4: 'https://media.bastropia.com/shows/story-videos/spacex-garage-reel.mp4',
        poster: 'https://media.bastropia.com/posters/story-videos/spacex-garage.jpg',
        durationSeconds: 44,
        vertical: true,
      },
    },
    {
      id: 'small-towns-bastrop-county-rosanky-texas-guide',
      title: 'Rosanky reel',
      pubDate: '2026-12-12T15:30:00-06:00',
      video: {
        mp4: 'https://media.bastropia.com/shows/story-videos/rosanky-reel.mp4',
        poster: 'https://media.bastropia.com/posters/story-videos/rosanky.jpg',
        durationSeconds: 51,
        vertical: true,
      },
    },
  ]);
  const dec20 = todayNewsVideos(stories, central('2026-12-20', 12));
  assert.deepEqual(
    dec20.map((v) => v.videoId),
    ['story:spacex-bastrop-60m-parking-garage-amenity-hub-fm-1209-dec-20-2026'],
  );
  const dec21 = todayNewsVideos(stories, central('2026-12-21', 8));
  assert.deepEqual(dec21, []);
  const shelf = publishedStoryVideos(stories);
  assert.deepEqual(
    shelf.map((v) => v.videoId),
    [
      'story:spacex-bastrop-60m-parking-garage-amenity-hub-fm-1209-dec-20-2026',
      'story:small-towns-bastrop-county-rosanky-texas-guide',
    ],
  );
});

test('Up Next is the following 24-hour slot, with Central start time and a countdown', () => {
  const videos = [
    yt('daily21', 'Bastropia Daily | Monday, Dec. 21, 2026', '2026-12-21T06:30:00-06:00', { durationSeconds: 130 }),
    yt('story21', 'Today story', '2026-12-21T09:00:00-06:00', { story: true, durationSeconds: 90 }),
  ];
  const grid = createGrid(sched, catalog, resolveLocalPool(filterTodayNews(videos, central('2026-12-21', 6))));
  const start = central('2026-12-21', 6);
  const now = grid.at(start)!;
  const next = upNextForPlayer(grid, start)!;
  assert.ok(next.title);
  assert.equal(next.startMs, now.now.endsAtMs);
  assert.ok(next.startMs > start);
  assert.match(next.startLabel, /\d/);
  assert.equal(next.startsInMs, now.now.remainingMs);
  assert.match(upNextWhen(next), /in /);

  // Crossing into the next slot updates the overlay target.
  const later = upNextForPlayer(grid, next.startMs)!;
  assert.notEqual(later.startMs, next.startMs);
  assert.equal(later.startMs, grid.at(next.startMs)!.now.endsAtMs);

  // Last moments of a broadcast day still resolve the next day's first slot.
  const beforeDawn = central('2026-12-22', 5, 59, 50);
  const overnight = upNextForPlayer(grid, beforeDawn);
  assert.ok(overnight);
  assert.ok(overnight!.startMs >= beforeDawn);
});

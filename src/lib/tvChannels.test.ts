import assert from 'node:assert/strict';
import { test } from 'node:test';
import rawCatalog from '../data/tv-catalog.json' with { type: 'json' };
import { slimCatalog, type GridVideo } from './tvGrid.ts';
import {
  TV_CHANNELS,
  backToLive,
  channelById,
  channelPlaylist,
  nextChannelId,
  playOnDemand,
  switchChannel,
  upNextInPlaylist,
} from './tvChannels.ts';

const catalog = slimCatalog(rawCatalog as never);
const news: GridVideo[] = [
  { source: 'youtube', videoId: 'dailyxxxxxxx', title: 'Bastropia Daily | Monday', durationSeconds: 120, published: '2026-12-21T06:30:00-06:00' },
  { source: 'youtube', videoId: 'qrhLhiW4k4c', title: 'How Bastrop County Worships #Shorts', durationSeconds: 57, short: true, story: true, published: '2026-12-21T12:00:00-06:00' },
];

test('channel pills are Live 24/7, Today’s News, Stories, Classic Movies, Classic TV and City Council', () => {
  assert.deepEqual(
    TV_CHANNELS.map((c) => [c.id, c.label]),
    [
      ['live', 'Live 24/7'],
      ['news', "Today's News"],
      ['stories', 'Stories'],
      ['movies', 'Classic Movies'],
      ['classics', 'Classic TV'],
      ['council', 'City Council'],
    ],
  );
  assert.equal(channelById('live').live, true);
  assert.equal(channelById('news').live, false);
  assert.equal(channelById('council').live, false);
});

test('switching channels is keyboard-friendly and wraps', () => {
  assert.equal(nextChannelId('live', 1), 'news');
  assert.equal(nextChannelId('news', 1), 'stories');
  assert.equal(nextChannelId('council', 1), 'live');
  assert.equal(nextChannelId('live', -1), 'council');
  const switched = switchChannel({ channelId: 'live', mode: 'live', videoId: null }, 'movies');
  assert.deepEqual(switched, { channelId: 'movies', mode: 'channel', videoId: null });
  assert.deepEqual(switchChannel({ channelId: 'live', mode: 'live', videoId: null }, 'council'), {
    channelId: 'council',
    mode: 'ondemand',
    videoId: null,
  });
});

test('Today’s News playlist keeps vertical story videos; empty news stays empty', () => {
  const list = channelPlaylist('news', { news, catalog });
  assert.equal(list.length, 2);
  assert.ok(list.some((v) => v.videoId === 'qrhLhiW4k4c' && v.short));
  assert.deepEqual(channelPlaylist('news', { news: [], catalog }), []);
});

test('Stories channel lists evergreen story reels even when Today’s News is empty', () => {
  const stories: GridVideo[] = [
    {
      source: 'mp4',
      videoId: 'story:spacex-bastrop-60m-parking-garage-amenity-hub-fm-1209-dec-20-2026',
      title: 'SpaceX garage reel',
      durationSeconds: 44,
      short: true,
      vertical: true,
      story: true,
      published: '2026-12-20T06:30:00-06:00',
      src: 'https://media.bastropia.com/shows/story-videos/spacex-garage-reel.mp4',
      poster: 'https://media.bastropia.com/posters/story-videos/spacex-garage.jpg',
      href: '/news/spacex-bastrop-60m-parking-garage-amenity-hub-fm-1209-dec-20-2026',
    },
    {
      source: 'mp4',
      videoId: 'story:small-towns-bastrop-county-rosanky-texas-guide',
      title: 'Rosanky reel',
      durationSeconds: 51,
      short: true,
      vertical: true,
      story: true,
      published: '2026-12-12T15:30:00-06:00',
      src: 'https://media.bastropia.com/shows/story-videos/rosanky-reel.mp4',
      poster: 'https://media.bastropia.com/posters/story-videos/rosanky.jpg',
      href: '/news/small-towns-bastrop-county-rosanky-texas-guide',
    },
  ];
  const list = channelPlaylist('stories', { news: [], stories, catalog });
  assert.equal(list.length, 2);
  assert.equal(list[0].durationSeconds, 44);
  assert.equal(list[0].poster, 'https://media.bastropia.com/posters/story-videos/spacex-garage.jpg');
  assert.equal(list[1].href, '/news/small-towns-bastrop-county-rosanky-texas-guide');
  assert.ok(list.every((v) => v.vertical && v.story));
  assert.deepEqual(channelPlaylist('news', { news: [], stories, catalog }), []);
});

test('Classic Movies and Classic TV list hosted Tier 1 titles', () => {
  const movies = channelPlaylist('movies', { news, catalog });
  const titles = movies.map((v) => v.title).join(' | ');
  assert.match(titles, /His Girl Friday/);
  assert.match(titles, /Detour/);
  assert.match(titles, /The Stranger/);
  assert.match(titles, /Angel and the Badman/);
  assert.ok(movies.every((v) => v.r2 && v.src?.includes('/shows/classic-movies/')));
  assert.ok(movies.some((v) => v.poster?.includes('/posters/classic-movies/')));

  const classics = channelPlaylist('classics', { news, catalog });
  const shows = classics.map((v) => v.title).join(' | ');
  assert.match(shows, /Dragnet/);
  assert.match(shows, /Sherlock Holmes/);
  assert.ok(!/Superman/i.test(shows), 'not-promotable titles stay unnamed');
  assert.ok(classics.every((v) => v.r2 && v.source === 'mp4'));
  assert.ok(classics.some((v) => v.poster?.includes('/posters/')));
});

test('City Council playlist is official on-demand YouTube and stays off the live channel', () => {
  const council = channelPlaylist('council', { news, catalog });
  assert.equal(council.length, 32);
  assert.ok(council.every((v) => v.source === 'youtube' && v.videoId.length === 11));
  assert.equal(council[0].videoId, 'aim3DXl2UIQ');
  assert.deepEqual(channelPlaylist('live', { news, catalog }), []);
  const watching = playOnDemand({ channelId: 'council', mode: 'ondemand', videoId: council[0].videoId }, council[3]);
  assert.equal(watching.mode, 'ondemand');
  assert.equal(watching.channelId, 'council');
  assert.equal(watching.videoId, council[3].videoId);
  assert.deepEqual(backToLive(watching), { channelId: 'live', mode: 'live', videoId: null });
});

test('on-demand playback and Back to Live restore the live channel', () => {
  const movies = channelPlaylist('movies', { news, catalog });
  const pick = movies.find((v) => /Detour/.test(v.title))!;
  const watching = playOnDemand({ channelId: 'movies', mode: 'channel', videoId: null }, pick);
  assert.equal(watching.mode, 'ondemand');
  assert.equal(watching.videoId, pick.videoId);
  assert.equal(watching.channelId, 'movies');
  assert.deepEqual(backToLive(watching), { channelId: 'live', mode: 'live', videoId: null });
});

test('channel Up Next is the following playlist item and wraps', () => {
  const list = channelPlaylist('news', { news, catalog });
  const next = upNextInPlaylist(list, list[0].videoId)!;
  assert.equal(next.videoId, list[1].videoId);
  const wrap = upNextInPlaylist(list, list[list.length - 1].videoId)!;
  assert.equal(wrap.videoId, list[0].videoId);
  assert.equal(upNextInPlaylist([], 'x'), null);
});

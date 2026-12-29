import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DailyVideoRecord, FeedEntry } from './dailyVideoFeed.ts';
import type { LatestVideo } from './youtubeLatest.ts';
import { youtubeChannels } from '../data/youtubeChannels.ts';
import { dailyItems, dailyItemsFromChannel, localItems, relativeWhen, watchPlaylist } from './watchPlaylist.ts';

const now = Date.parse('2026-12-21T18:00:00.000Z');

const entries: FeedEntry[] = [
  {
    videoId: 'shortshort1',
    title: 'Bastropia Daily in 30 seconds #Shorts',
    published: '2026-12-21T16:00:00.000Z',
    link: 'https://www.youtube.com/shorts/shortshort1',
  },
  {
    videoId: 'newerfull01',
    title: 'Bastropia Daily | Monday, Dec. 21, 2026',
    published: '2026-12-21T14:00:00.000Z',
    link: 'https://www.youtube.com/watch?v=newerfull01',
  },
  {
    videoId: 'olderfull01',
    title: 'Bastropia Daily | Sunday, Dec. 20, 2026',
    published: '2026-12-20T14:00:00.000Z',
    link: 'https://www.youtube.com/watch?v=olderfull01',
  },
];

const featured: DailyVideoRecord = {
  videoId: 'stalekv0001',
  title: 'Bastropia Daily | Saturday',
  published: '2026-12-19T14:00:00.000Z',
  checkedAt: '2026-12-19T15:00:00.000Z',
};

const local: LatestVideo = {
  channel: youtubeChannels[3],
  videoId: 'localvideo1',
  title: 'City Council',
  when: '2 days ago',
  ageMinutes: 2880,
  href: 'https://www.youtube.com/watch?v=localvideo1',
  channelHref: 'https://www.youtube.com/@BTXNTVOnline',
  thumb: 'https://i.ytimg.com/vi/localvideo1/hqdefault.jpg',
};

test('relativeWhen uses hours and days', () => {
  assert.equal(relativeWhen('2026-12-21T16:00:00.000Z', now), '2 hours ago');
  assert.equal(relativeWhen('2026-12-20T18:00:00.000Z', now), '1 day ago');
  assert.equal(relativeWhen('', now), '');
});

test('dailyItems drops Shorts and keeps the newest full episode first', () => {
  const items = dailyItems(entries, featured, now);
  assert.deepEqual(
    items.map((item) => item.videoId),
    ['newerfull01', 'olderfull01', 'stalekv0001'],
  );
  assert.equal(items[0]?.source, 'Bastropia Daily · Morning Edition');
  assert.equal(items[0]?.group, 'daily');
  assert.equal(items[0]?.when, '4 hours ago');
});

test('dailyItems labels an Evening Edition and still drops Shorts', () => {
  const items = dailyItems(
    [
      {
        videoId: '44RnLaEeah4',
        title: 'TCEQ Deadline Tonight: Evening Edition #Shorts',
        published: '2026-12-29T02:20:08.000Z',
        link: 'https://www.youtube.com/shorts/44RnLaEeah4',
      },
      {
        videoId: 'eveningvid1',
        title: 'Evening Edition: TCEQ Deadline Tonight | Bastropia Daily',
        published: '2026-12-30T00:05:00.000Z',
        link: 'https://www.youtube.com/watch?v=eveningvid1',
      },
      ...entries,
    ],
    featured,
    now,
  );
  assert.equal(items[0]?.videoId, 'eveningvid1');
  assert.equal(items[0]?.source, 'Bastropia Daily · Evening Edition');
  assert.equal(items.some((item) => item.videoId === '44RnLaEeah4'), false);
});

test('dailyItems does not restore a saved Short as the featured episode', () => {
  const items = dailyItems(
    entries,
    {
      videoId: '44RnLaEeah4',
      title: 'TCEQ Deadline Tonight: Evening Edition #Shorts',
      published: '2026-12-29T02:20:08.000Z',
      checkedAt: '2026-12-29T02:25:00.000Z',
    },
    now,
  );
  assert.equal(items.some((item) => item.videoId === '44RnLaEeah4'), false);
  assert.equal(items[0]?.videoId, 'newerfull01');
});

test('dailyItems still lists the saved episode when the feed is empty', () => {
  const items = dailyItems([], featured, now);
  assert.equal(items.length, 1);
  assert.equal(items[0]?.videoId, 'stalekv0001');
  assert.equal(items[0]?.when, '2 days ago');
});

test('channel page episodes keep their spoken age and skip a Short', () => {
  const items = dailyItemsFromChannel(
    [
      { videoId: 'shortshort1', title: 'County notes #Shorts', when: '1 hour ago' },
      { videoId: 'newerfull01', title: 'Bastropia Daily | Monday', when: '12 hours ago' },
    ],
    featured,
    now,
  );
  assert.deepEqual(items.map((item) => item.videoId), ['newerfull01']);
  assert.equal(items[0]?.when, '12 hours ago');
  assert.equal(items[0]?.group, 'daily');
});

test('watchPlaylist puts Daily episodes ahead of local channels and drops duplicate ids', () => {
  const daily = dailyItems(entries, null, now);
  const items = watchPlaylist(daily, [
    ...localItems([local]),
    { ...localItems([local])[0]!, videoId: 'newerfull01' },
  ]);
  assert.equal(items[0]?.videoId, 'newerfull01');
  assert.equal(items.at(-1)?.source, 'City of Bastrop');
  assert.equal(items.filter((item) => item.videoId === 'newerfull01').length, 1);
  assert.equal(items.at(-1)?.group, 'local');
});

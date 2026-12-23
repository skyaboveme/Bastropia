import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DailyVideoRecord, FeedEntry } from './dailyVideoFeed.ts';
import {
  HOME_STORY_LIMIT,
  homeStoryThumb,
  homeStoryVideos,
  shortStoryTitle,
} from './homeStoryVideos.ts';

const daily: DailyVideoRecord = {
  videoId: 'bEjVzkcaWQ8',
  title: 'Bastropia Daily: On Christmas Break (Dec. 22 – Jan. 1)',
  published: '2026-12-22T18:32:58.000Z',
  checkedAt: '2026-12-23T12:00:00.000Z',
};

const entries: FeedEntry[] = [
  {
    videoId: 'B7MZvFJOOho',
    title: 'Cedar Creek, Texas: Small Towns of Bastrop County #Shorts',
    published: '2026-12-23T17:16:08.000Z',
    link: 'https://www.youtube.com/shorts/B7MZvFJOOho',
  },
  {
    videoId: '70EjhvHYJMY',
    title: 'McDade, Texas: Small Towns of Bastrop County #Shorts',
    published: '2026-12-23T17:14:45.000Z',
    link: 'https://www.youtube.com/shorts/70EjhvHYJMY',
  },
  {
    videoId: 'bEjVzkcaWQ8',
    title: 'Bastropia Daily: On Christmas Break (Dec. 22 – Jan. 1)',
    published: '2026-12-22T18:32:58.000Z',
    link: 'https://www.youtube.com/watch?v=bEjVzkcaWQ8',
  },
  {
    videoId: 'ciPfVEVDObo',
    title: 'Paige, Texas: Small Towns of Bastrop County #Shorts',
    published: '2026-12-22T17:29:00.000Z',
    link: 'https://www.youtube.com/shorts/ciPfVEVDObo',
  },
  {
    videoId: 'olderDaily1',
    title: 'Bastropia Daily | Sunday, Dec. 21, 2026',
    published: '2026-12-21T14:00:00.000Z',
    link: 'https://www.youtube.com/watch?v=olderDaily1',
  },
  {
    videoId: 'B7MZvFJOOho',
    title: 'Cedar Creek duplicate #Shorts',
    published: '2026-12-20T12:00:00.000Z',
    link: 'https://www.youtube.com/shorts/B7MZvFJOOho',
  },
];

test('shortStoryTitle drops the Shorts hashtag and extra spaces', () => {
  assert.equal(
    shortStoryTitle('Cedar Creek, Texas: Small Towns of Bastrop County #Shorts'),
    'Cedar Creek, Texas: Small Towns of Bastrop County',
  );
  assert.equal(shortStoryTitle('  County notes  #shorts  '), 'County notes');
  assert.equal(shortStoryTitle('Bastropia Daily | Monday'), 'Bastropia Daily | Monday');
});

test('homeStoryThumb uses a portrait frame for Shorts and a landscape frame otherwise', () => {
  assert.equal(homeStoryThumb('B7MZvFJOOho', true), 'https://i.ytimg.com/vi/B7MZvFJOOho/oardefault.jpg');
  assert.equal(homeStoryThumb('bEjVzkcaWQ8', false), 'https://i.ytimg.com/vi/bEjVzkcaWQ8/hqdefault.jpg');
});

test('homeStoryVideos keeps the Daily first, then newest unique stories', () => {
  const items = homeStoryVideos(entries, daily);
  assert.equal(items[0]?.videoId, 'bEjVzkcaWQ8');
  assert.equal(items[0]?.daily, true);
  assert.equal(items[0]?.short, false);
  assert.deepEqual(
    items.map((item) => item.videoId),
    ['bEjVzkcaWQ8', 'B7MZvFJOOho', '70EjhvHYJMY', 'ciPfVEVDObo', 'olderDaily1'],
  );
  assert.equal(items[1]?.short, true);
  assert.equal(items[1]?.shortTitle, 'Cedar Creek, Texas: Small Towns of Bastrop County');
  assert.equal(items.filter((item) => item.videoId === 'B7MZvFJOOho').length, 1);
  assert.equal(items.filter((item) => item.videoId === 'bEjVzkcaWQ8').length, 1);
});

test('homeStoryVideos still lists the saved Daily when the feed is empty', () => {
  const items = homeStoryVideos([], daily);
  assert.equal(items.length, 1);
  assert.equal(items[0]?.videoId, 'bEjVzkcaWQ8');
  assert.equal(items[0]?.daily, true);
});

test('homeStoryVideos returns an empty list when the feed and Daily are both missing', () => {
  assert.deepEqual(homeStoryVideos([], null), []);
});

test('homeStoryVideos caps the row and keeps Daily in the first slot', () => {
  const many: FeedEntry[] = Array.from({ length: 12 }, (_, index) => {
    const videoId = `storyvid${String(index).padStart(3, '0')}`;
    return {
      videoId,
      title: `Story ${index} #Shorts`,
      published: `2026-12-${String(23 - index).padStart(2, '0')}T12:00:00.000Z`,
      link: `https://www.youtube.com/shorts/${videoId}`,
    };
  });
  const items = homeStoryVideos(many, daily);
  assert.equal(items.length, HOME_STORY_LIMIT);
  assert.equal(items[0]?.videoId, daily.videoId);
  assert.equal(items[1]?.videoId, many[0]?.videoId);
});

test('a Short marked only by its title still counts as vertical', () => {
  const items = homeStoryVideos(
    [
      {
        videoId: 'titleShort1',
        title: 'County notes #Shorts',
        published: '2026-12-23T10:00:00.000Z',
        link: 'https://www.youtube.com/watch?v=titleShort1',
      },
    ],
    daily,
  );
  assert.equal(items[1]?.short, true);
  assert.equal(items[1]?.thumb, 'https://i.ytimg.com/vi/titleShort1/oardefault.jpg');
});

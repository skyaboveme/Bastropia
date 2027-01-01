import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DailyVideoRecord, FeedEntry } from './dailyVideoFeed.ts';
import {
  homeStoryThumb,
  homeStoryVideos,
  isDailyRecapShort,
  isSmallTownShort,
  displayStoryTitle,
  mergeChannelUploads,
  mergeStoryClips,
  parseUploadsPlaylist,
  shortStoryTitle,
  storyClipsFromNews,
} from './homeStoryVideos.ts';

const daily: DailyVideoRecord = {
  videoId: 'bEjVzkcaWQ8',
  title: 'Bastropia Daily: On Christmas Break (Dec. 22 – Jan. 1)',
  published: '2026-12-22T18:32:58.000Z',
  checkedAt: '2026-12-23T12:00:00.000Z',
};

const feed: FeedEntry[] = [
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
    videoId: 'bRQ-_tmOLAA',
    title: 'James H. Long Railroad Park in Smithville, Texas #Shorts',
    published: '2026-12-21T21:20:14.000Z',
    link: 'https://www.youtube.com/shorts/bRQ-_tmOLAA',
  },
  {
    videoId: 'Teuiv_d6hm8',
    title: "SH 71's Last Traffic Lights in Bastrop County #Shorts",
    published: '2026-12-21T21:13:35.000Z',
    link: 'https://www.youtube.com/shorts/Teuiv_d6hm8',
  },
  {
    videoId: 'ooSK_AF7JVY',
    title: 'SH 71 Overpass Bids & $60M SpaceX Garage | Bastropia Daily',
    published: '2026-12-21T12:43:00.000Z',
    link: 'https://www.youtube.com/watch?v=ooSK_AF7JVY',
  },
  {
    videoId: 'no7jeA0NS20',
    title: 'SH 71 Overpass Bids & $60M SpaceX Garage #Shorts',
    published: '2026-12-21T12:41:00.000Z',
    link: 'https://www.youtube.com/shorts/no7jeA0NS20',
  },
];

const savedStories: FeedEntry[] = [
  {
    videoId: 'qrhLhiW4k4c',
    title: 'How Bastrop County Worships: 2020 Religion Census',
    published: '2026-12-06T12:00:00.000Z',
    link: 'https://www.youtube.com/shorts/qrhLhiW4k4c',
  },
  {
    videoId: 'UHV04qPmHH4',
    title: 'Bastrop Industrial Park Lands $5M Upgrade #Shorts',
    published: '2026-12-21T21:14:42.000Z',
    link: 'https://www.youtube.com/shorts/UHV04qPmHH4',
  },
  {
    videoId: 'XCsHftZZp_M',
    title: 'Christmas Week in Bastrop County: Closures & Trash Shift #Shorts',
    published: '2026-12-21T21:19:21.000Z',
    link: 'https://www.youtube.com/shorts/XCsHftZZp_M',
  },
  {
    videoId: '53_5rTa2QL0',
    title: 'Bastrop ISD Earns Cream of the Crop State Award #Shorts',
    published: '2026-12-21T21:17:47.000Z',
    link: 'https://www.youtube.com/shorts/53_5rTa2QL0',
  },
  {
    videoId: 'cXK8Wovd8Mw',
    title: 'Red Rock, Texas: Small Towns of Bastrop County #Shorts',
    published: '2026-12-21T17:21:17.000Z',
    link: 'https://www.youtube.com/shorts/cXK8Wovd8Mw',
  },
];

test('shortStoryTitle drops the Shorts hashtag and extra spaces', () => {
  assert.equal(
    shortStoryTitle('Cedar Creek, Texas: Small Towns of Bastrop County #Shorts'),
    'Cedar Creek, Texas: Small Towns of Bastrop County',
  );
  assert.equal(shortStoryTitle('  County notes  #shorts  '), 'County notes');
});

test('displayStoryTitle keeps story names readable and shortens Small Towns suffixes', () => {
  assert.equal(
    displayStoryTitle('Cedar Creek, Texas: Small Towns of Bastrop County #Shorts', 'town'),
    'Cedar Creek, Texas',
  );
  assert.equal(
    displayStoryTitle("SH 71's Last Traffic Lights in Bastrop County #Shorts", 'story'),
    "SH 71's Last Traffic Lights in Bastrop County",
  );
  assert.equal(
    displayStoryTitle('Bastropia Daily: On Christmas Break (Dec. 22 – Jan. 1)', 'daily'),
    'On Christmas Break (Dec. 22 – Jan. 1)',
  );
});

test('homeStoryThumb uses a portrait frame for Shorts and a landscape frame otherwise', () => {
  assert.equal(homeStoryThumb('B7MZvFJOOho', true), 'https://i.ytimg.com/vi/B7MZvFJOOho/oardefault.jpg');
  assert.equal(homeStoryThumb('bEjVzkcaWQ8', false), 'https://i.ytimg.com/vi/bEjVzkcaWQ8/hqdefault.jpg');
});

test('Small Towns Shorts and Daily recap Shorts are classified apart from story clips', () => {
  assert.equal(isSmallTownShort(feed[0]!), true);
  assert.equal(isSmallTownShort(feed[3]!), false);
  const dailyTitles = ['SH 71 Overpass Bids & $60M SpaceX Garage | Bastropia Daily'];
  assert.equal(isDailyRecapShort(feed[6]!, dailyTitles), true);
  assert.equal(
    isDailyRecapShort(
      {
        videoId: 'xcAw7Te-gnU',
        title: 'Bastropia Daily in 30 seconds | Dec. 11, 2026 #Shorts',
        published: '2026-12-11T12:00:00.000Z',
        link: 'https://www.youtube.com/shorts/xcAw7Te-gnU',
      },
      dailyTitles,
    ),
    true,
  );
  assert.equal(isDailyRecapShort(feed[4]!, dailyTitles), false);
  assert.equal(
    isDailyRecapShort(
      {
        videoId: 'XOEZKZuNiEI',
        title: "Freebirds Is Coming to Bastrop's Burleson Crossing #Shorts",
        published: '2026-12-17T12:00:00.000Z',
        link: 'https://www.youtube.com/shorts/XOEZKZuNiEI',
      },
      ["Freebirds Coming to Bastrop's Burleson Crossing | Bastropia Daily"],
    ),
    true,
  );
});

test('storyClipsFromNews keeps YouTube story ids and skips hosted MP4s', () => {
  const clips = storyClipsFromNews([
    {
      id: 'sh-71',
      title: 'SH 71 story',
      pubDate: '2026-12-21T21:13:35.000Z',
      video: { youtube: 'Teuiv_d6hm8', title: "SH 71's Last Traffic Lights in Bastrop County" },
    },
    {
      id: 'spacex',
      title: 'SpaceX garage',
      pubDate: '2026-12-20T12:00:00.000Z',
      video: { mp4: 'https://media.bastropia.com/shows/story-videos/spacex-garage-reel.mp4' },
    },
  ]);
  assert.deepEqual(
    clips.map((clip) => clip.videoId),
    ['Teuiv_d6hm8'],
  );
});

test('mergeStoryClips keeps a saved story after it falls off the live feed', () => {
  const merged = mergeStoryClips(feed, savedStories);
  assert.equal(merged.some((clip) => clip.videoId === 'qrhLhiW4k4c'), true);
  assert.equal(merged.filter((clip) => clip.videoId === 'Teuiv_d6hm8').length, 1);
});

test('homeStoryVideos lists the newest videos first, including earlier Dailies, with no short cap', () => {
  const items = homeStoryVideos({
    feed,
    saved: savedStories,
    featured: daily,
    storyIds: ['qrhLhiW4k4c', 'UHV04qPmHH4', 'Teuiv_d6hm8', 'bRQ-_tmOLAA', 'XCsHftZZp_M', '53_5rTa2QL0'],
  });
  assert.deepEqual(
    items.map((item) => item.videoId),
    [
      'B7MZvFJOOho',
      '70EjhvHYJMY',
      'bEjVzkcaWQ8',
      'bRQ-_tmOLAA',
      'XCsHftZZp_M',
      '53_5rTa2QL0',
      'UHV04qPmHH4',
      'Teuiv_d6hm8',
      'cXK8Wovd8Mw',
      'ooSK_AF7JVY',
      'qrhLhiW4k4c',
    ],
  );
  assert.equal(items.find((item) => item.videoId === 'bEjVzkcaWQ8')?.kind, 'daily');
  assert.equal(items.find((item) => item.videoId === 'ooSK_AF7JVY')?.kind, 'daily');
  assert.equal(items.some((item) => item.videoId === 'no7jeA0NS20'), false);
  assert.ok(items.length > 8);
});

test('a new RSS story Short appears without being in the saved list', () => {
  const items = homeStoryVideos({
    feed: [
      ...feed,
      {
        videoId: 'newstory001',
        title: 'County burn ban update #Shorts',
        published: '2026-12-23T18:00:00.000Z',
        link: 'https://www.youtube.com/shorts/newstory001',
      },
    ],
    saved: savedStories,
    featured: daily,
    storyIds: ['qrhLhiW4k4c'],
  });
  assert.equal(items[0]?.videoId, 'newstory001');
  assert.equal(items[0]?.kind, 'story');
});

test('homeStoryVideos still lists the saved Daily and stories when the feed is empty', () => {
  const items = homeStoryVideos({
    feed: [],
    saved: savedStories,
    featured: daily,
    storyIds: ['qrhLhiW4k4c', 'UHV04qPmHH4'],
  });
  assert.equal(items[0]?.videoId, 'bEjVzkcaWQ8');
  assert.deepEqual(
    items.slice(1).map((item) => item.videoId),
    ['XCsHftZZp_M', '53_5rTa2QL0', 'UHV04qPmHH4', 'cXK8Wovd8Mw', 'qrhLhiW4k4c'],
  );
});

test('homeStoryVideos returns an empty list when the feed, saved clips, and Daily are all missing', () => {
  assert.deepEqual(homeStoryVideos({ feed: [], saved: [], featured: null, storyIds: [] }), []);
});

test('an Evening Edition stays the featured Daily and is not listed as a story', () => {
  const evening: DailyVideoRecord = {
    videoId: 'eveningvid1',
    title: 'Evening Edition: TCEQ Deadline Tonight | Bastropia Daily',
    published: '2026-12-30T00:05:00.000Z',
    checkedAt: '2026-12-30T00:10:00.000Z',
  };
  const items = homeStoryVideos({
    feed: [
      {
        videoId: 'eveningvid1',
        title: evening.title,
        published: evening.published,
        link: 'https://www.youtube.com/watch?v=eveningvid1',
      },
      ...feed,
    ],
    saved: savedStories,
    featured: evening,
    storyIds: ['qrhLhiW4k4c'],
  });
  assert.equal(items[0]?.videoId, 'eveningvid1');
  assert.equal(items[0]?.kind, 'daily');
  assert.equal(items.filter((item) => item.videoId === 'eveningvid1').length, 1);
  assert.equal(items.some((item) => item.videoId === 'bEjVzkcaWQ8' && item.kind === 'daily'), true);
});

test('story Shorts stay in the homepage row beside an Evening Edition Daily', () => {
  const evening: DailyVideoRecord = {
    videoId: 'UkGP9rzobKQ',
    title: 'Evening Edition: TCEQ Deadline Tonight | Bastropia Daily',
    published: '2026-12-29T01:46:57.000Z',
    checkedAt: '2026-12-29T02:00:00.000Z',
  };
  const items = homeStoryVideos({
    feed: [
      {
        videoId: '44RnLaEeah4',
        title: 'TCEQ Deadline Tonight: Evening Edition #Shorts',
        published: '2026-12-29T02:20:08.000Z',
        link: 'https://www.youtube.com/shorts/44RnLaEeah4',
      },
      {
        videoId: 'UkGP9rzobKQ',
        title: evening.title,
        published: evening.published,
        link: 'https://www.youtube.com/watch?v=UkGP9rzobKQ',
      },
      {
        videoId: 'Teuiv_d6hm8',
        title: "SH 71's Last Traffic Lights in Bastrop County #Shorts",
        published: '2026-12-21T21:13:35.000Z',
        link: 'https://www.youtube.com/shorts/Teuiv_d6hm8',
      },
    ],
    saved: [],
    featured: evening,
    storyIds: [],
  });
  assert.equal(items[0]?.videoId, 'UkGP9rzobKQ');
  assert.equal(items[0]?.kind, 'daily');
  assert.equal(items.some((item) => item.videoId === 'Teuiv_d6hm8' && item.kind === 'story'), true);
  assert.equal(items.some((item) => item.videoId === '44RnLaEeah4'), false);
});

test('the newest Daily and Evening Edition lead the row, without their Shorts', () => {
  const featured: DailyVideoRecord = {
    videoId: 'fozvjxmm9-w',
    title: "Bastrop's Colorado River Jam Set for March 11–14 | Bastropia Daily",
    published: '2027-01-01T12:36:43.000Z',
    checkedAt: '2027-01-01T13:00:00.000Z',
  };
  const items = homeStoryVideos({
    feed: [
      {
        videoId: 'fozvjxmm9-w',
        title: featured.title,
        published: featured.published,
        link: 'https://www.youtube.com/watch?v=fozvjxmm9-w',
      },
      {
        videoId: 'f3MY1b4rDQI',
        title: "Bastrop's Colorado River Jam Set for March 11–14 #Shorts",
        published: '2027-01-01T12:35:56.000Z',
        link: 'https://www.youtube.com/shorts/f3MY1b4rDQI',
      },
      {
        videoId: 'mE6W7ikzLWc',
        title: 'Evening Edition: Bastrop County Rings In 2027 | Bastropia Daily',
        published: '2027-01-01T00:32:40.000Z',
        link: 'https://www.youtube.com/watch?v=mE6W7ikzLWc',
      },
      {
        videoId: 'ynbjLlpDU-I',
        title: 'Bastrop County Rings In 2027: Evening Edition #Shorts',
        published: '2027-01-01T00:28:26.000Z',
        link: 'https://www.youtube.com/shorts/ynbjLlpDU-I',
      },
      {
        videoId: 'I89oyt6Jorw',
        title: 'Merry Christmas, Bastrop County #Shorts',
        published: '2026-12-25T18:00:00.000Z',
        link: 'https://www.youtube.com/shorts/I89oyt6Jorw',
      },
    ],
    saved: [],
    featured,
    storyIds: [],
  });
  assert.deepEqual(
    items.map((item) => item.videoId),
    ['fozvjxmm9-w', 'mE6W7ikzLWc', 'I89oyt6Jorw'],
  );
  assert.equal(items[0]?.kind, 'daily');
  assert.equal(items[1]?.kind, 'daily');
  assert.equal(items[1]?.short, false);
});

test('parseUploadsPlaylist keeps videos past the RSS window and marks Shorts', () => {
  const now = Date.parse('2027-01-01T22:00:00.000Z');
  const entries = parseUploadsPlaylist(
    {
      contents: {
        lockupViewModel: {
          contentId: '0hKxRG-OZVM',
          metadata: {
            lockupMetadataViewModel: {
              title: { content: 'TCEQ Power Plant Deadline & Smithville SH 95 | Bastropia Daily' },
              metadata: {
                contentMetadataViewModel: {
                  metadataRows: [{ metadataParts: [{ text: { content: '4 days ago' } }] }],
                },
              },
            },
          },
        },
      },
      next: {
        lockupViewModel: {
          contentId: 'I89oyt6Jorw',
          metadata: {
            lockupMetadataViewModel: {
              title: { content: 'Merry Christmas, Bastrop County #Shorts' },
              metadata: {
                contentMetadataViewModel: {
                  metadataRows: [{ metadataParts: [{ text: { content: '7 days ago' } }] }],
                },
              },
            },
          },
        },
      },
    },
    now,
  );
  assert.equal(entries[0]?.videoId, '0hKxRG-OZVM');
  assert.equal(entries[0]?.link, 'https://www.youtube.com/watch?v=0hKxRG-OZVM');
  assert.equal(entries[1]?.videoId, 'I89oyt6Jorw');
  assert.equal(entries[1]?.link, 'https://www.youtube.com/shorts/I89oyt6Jorw');
  assert.ok(Date.parse(entries[0]!.published) > Date.parse(entries[1]!.published));
});

test('mergeChannelUploads keeps playlist order when a relative date would jump ahead', () => {
  const merged = mergeChannelUploads(
    [
      {
        videoId: 'JNG8CkJbFYU',
        title: "Bastrop County New Year's Closures & Trash Changes | Bastropia Daily",
        published: '2026-12-29T12:33:15.000Z',
        link: 'https://www.youtube.com/watch?v=JNG8CkJbFYU',
      },
    ],
    [
      {
        videoId: 'JNG8CkJbFYU',
        title: "Bastrop County New Year's Closures & Trash Changes | Bastropia Daily",
        published: '2026-12-29T21:55:00.000Z',
        link: 'https://www.youtube.com/watch?v=JNG8CkJbFYU',
      },
      {
        videoId: 'UkGP9rzobKQ',
        title: 'Evening Edition: TCEQ Deadline Tonight | Bastropia Daily',
        published: '2026-12-29T21:55:04.000Z',
        link: 'https://www.youtube.com/watch?v=UkGP9rzobKQ',
      },
    ],
  );
  assert.equal(merged[0]?.videoId, 'JNG8CkJbFYU');
  assert.equal(merged[0]?.published, '2026-12-29T12:33:15.000Z');
  assert.equal(merged[1]?.videoId, 'UkGP9rzobKQ');
  assert.ok(Date.parse(merged[1]!.published) < Date.parse(merged[0]!.published));
});

test('mergeStoryClips fills a missing publish date from a later copy', () => {
  const merged = mergeStoryClips(
    [
      {
        videoId: 'wrPwh7JsiE4',
        title: 'Bastrop County Commissioners Court Dec. 28 Agenda',
        published: '',
        link: 'https://www.youtube.com/shorts/wrPwh7JsiE4',
      },
    ],
    [
      {
        videoId: 'wrPwh7JsiE4',
        title: 'Bastrop County Commissioners Court Dec. 28 Agenda #Shorts',
        published: '2026-12-21T21:18:00.000Z',
        link: 'https://www.youtube.com/shorts/wrPwh7JsiE4',
      },
    ],
  );
  assert.equal(merged[0]?.published, '2026-12-21T21:18:00.000Z');
  assert.equal(merged[0]?.title, 'Bastrop County Commissioners Court Dec. 28 Agenda');
});

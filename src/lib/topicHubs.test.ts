import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TOPIC_HUBS,
  eventsForHub,
  storiesForHub,
  storyMatchesHub,
  topicHubBySlug,
  videosForHub,
  type HubStory,
} from './topicHubs.ts';

const day = (iso: string) => new Date(iso);

function story(partial: Partial<HubStory> & Pick<HubStory, 'id' | 'title'>): HubStory {
  return {
    description: partial.description ?? '',
    place: partial.place ?? 'Bastrop County',
    pubDate: partial.pubDate ?? day('2026-12-20T12:00:00Z'),
    ...partial,
  };
}

const roads = topicHubBySlug('sh-71-and-roads')!;
const spacex = topicHubBySlug('fm-1209-spacex-boring')!;
const taxes = topicHubBySlug('property-taxes')!;
const water = topicHubBySlug('water-and-power-plants')!;

test('the four hubs keep the requested slugs', () => {
  assert.deepEqual(
    TOPIC_HUBS.map((hub) => hub.slug),
    ['sh-71-and-roads', 'fm-1209-spacex-boring', 'property-taxes', 'water-and-power-plants'],
  );
});

test('road stories match SH 71, FM 969, and TxDOT without pulling a daily briefing', () => {
  const pool = [
    story({ id: 'sh-71-overpass', title: 'SH 71 overpass bids open at Pope Bend' }),
    story({ id: 'fm-969-signal', title: 'FM 969 corridor study meeting' }),
    story({
      id: 'bastropia-daily-2026-12-21',
      title: 'Bastropia Daily: SH 71 and weather',
      thread: 'daily-briefing',
    }),
    story({ id: 'whataburger', title: 'Whataburger reopens on SH 71' }),
  ];
  const ids = storiesForHub(pool, roads).map((item) => item.id);
  assert.equal(ids.includes('sh-71-overpass'), true);
  assert.equal(ids.includes('fm-969-signal'), true);
  assert.equal(ids.includes('whataburger'), true);
  assert.equal(ids.includes('bastropia-daily-2026-12-21'), false);
});

test('SpaceX, Boring, tax, and TCEQ stories land on the matching hub', () => {
  assert.equal(storyMatchesHub(story({ id: 'starlink', title: 'SpaceX files a garage on FM 1209' }), spacex), true);
  assert.equal(storyMatchesHub(story({ id: 'boring', title: 'The Boring Company names a Bastrop control center' }), spacex), true);
  assert.equal(storyMatchesHub(story({ id: 'rate', title: 'Bastrop ISD sets its 2026-27 tax rate' }), taxes), true);
  assert.equal(storyMatchesHub(story({ id: 'tceq', title: 'Cedar Creek residents press TCEQ on a gas plant' }), water), true);
  assert.equal(storyMatchesHub(story({ id: 'eats', title: 'A new cafe opens downtown' }), water), false);
});

test('hub stories sort newest first', () => {
  const pool = [
    story({ id: 'older', title: 'TxDOT posts an SH 71 letting', pubDate: day('2026-12-01T12:00:00Z') }),
    story({ id: 'newer', title: 'SH 71 Tucker Hill beams go up', pubDate: day('2026-12-21T12:00:00Z') }),
  ];
  assert.deepEqual(
    storiesForHub(pool, roads).map((item) => item.id),
    ['newer', 'older'],
  );
});

test('hub videos come from matching story clips and extra titles', () => {
  const pool = [
    story({
      id: 'sh-71-clip',
      title: 'SH 71 last traffic lights',
      video: { youtube: 'Teuiv_d6hm8', title: 'SH 71 corridor' },
    }),
    story({ id: 'cafe', title: 'A cafe opens', video: { youtube: 'abcdefghijk' } }),
  ];
  const videos = videosForHub(pool, roads, [
    { href: '/videos', title: 'Cedar Creek Gas Plant Neighbors Head to TCEQ Today | Bastropia Daily', published: day('2026-12-16T12:00:00Z'), youtube: 'O-xuYzSnZ68' },
    { href: '/videos', title: 'SH 71 overpass work | Bastropia Daily', published: day('2026-12-18T12:00:00Z'), youtube: 'xxxxxxxxxxx' },
  ]);
  assert.equal(videos.some((item) => item.youtube === 'Teuiv_d6hm8'), true);
  assert.equal(videos.some((item) => item.youtube === 'xxxxxxxxxxx'), true);
  assert.equal(videos.some((item) => item.youtube === 'O-xuYzSnZ68'), false);
});

test('upcoming hub events match keywords and drop past listings', () => {
  const now = day('2026-12-28T15:00:00Z');
  const events = eventsForHub(
    [
      {
        id: 'court',
        title: 'Commissioners Court tax levy hearing',
        summary: 'Public hearing on the county tax rate.',
        venue: '804 Pecan',
        city: 'Bastrop',
        start: day('2026-12-29T15:00:00Z'),
      },
      {
        id: 'past',
        title: 'Old property tax workshop',
        summary: 'Already held.',
        venue: 'Bastrop',
        city: 'Bastrop',
        start: day('2026-12-01T15:00:00Z'),
      },
      {
        id: 'concert',
        title: 'Downtown concert',
        summary: 'Music on Main.',
        venue: 'Main Street',
        city: 'Bastrop',
        start: day('2026-12-30T01:00:00Z'),
      },
    ],
    taxes,
    now,
  );
  assert.deepEqual(
    events.map((item) => item.id),
    ['court'],
  );
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allowedStoryUrl,
  isBreakingCandidate,
  parseNwsAlerts,
  parseRssItems,
  publishedInstant,
  sameStory,
  selectBreaking,
  type BreakingCandidate,
} from './breakingTexas.ts';

const now = Date.parse('2026-12-04T18:00:00Z');

function item(partial: Partial<BreakingCandidate> & Pick<BreakingCandidate, 'title' | 'published'>): BreakingCandidate {
  return {
    outlet: 'KXAN',
    url: 'https://www.kxan.com/news/example',
    ...partial,
  };
}

const rss = `<?xml version="1.0"?>
<rss><channel>
<item>
  <title><![CDATA[ Fatal crash closes SH 71 in Bastrop ]]></title>
  <link>https://www.kxan.com/news/fatal-crash</link>
  <pubDate>Fri, 04 Dec 2026 16:30:00 GMT</pubDate>
  <category>Local</category>
</item>
<item>
  <title>Festival lineup announced</title>
  <link>https://www.kxan.com/news/festival</link>
  <pubDate>Fri, 04 Dec 2026 16:00:00 GMT</pubDate>
</item>
<item>
  <title>Smithville note</title>
  <link>https://smithvilletexasnews.com/story</link>
  <category>crash</category>
  <pubDate>Fri, 04 Dec 2026 17:00:00 GMT</pubDate>
</item>
</channel></rss>`;

test('a date-only DPS stamp is noon Central', () => {
  assert.equal(publishedInstant('December 4, 2026'), '2026-12-04T18:00:00.000Z');
});

test('rss parsing keeps headlines and drops blocked hosts', () => {
  const parsed = parseRssItems(rss, 'KXAN', 'https://www.kxan.com/news/texas/feed/');
  assert.deepEqual(parsed.map((row) => row.title), [
    'Fatal crash closes SH 71 in Bastrop',
    'Festival lineup announced',
  ]);
  assert.equal(parsed[0]?.categories?.[0], 'Local');
  assert.deepEqual(
    selectBreaking(parsed, now).map((story) => story.title),
    ['Fatal crash closes SH 71 in Bastrop'],
  );
});

test('nws keeps severe alerts and warning-level events, not a moderate advisory', () => {
  const parsed = parseNwsAlerts({
    features: [
      {
        id: 'https://api.weather.gov/alerts/tornado',
        properties: { headline: 'Tornado Warning', event: 'Tornado Warning', severity: 'Severe', sent: '2026-12-04T17:00:00Z' },
      },
      {
        id: 'https://api.weather.gov/alerts/flood',
        properties: { headline: 'Flash Flood Warning', event: 'Flash Flood Warning', severity: 'Moderate', sent: '2026-12-04T16:00:00Z' },
      },
      {
        id: 'https://api.weather.gov/alerts/fog',
        properties: { headline: 'Dense Fog Advisory', event: 'Dense Fog Advisory', severity: 'Moderate', sent: '2026-12-04T17:30:00Z' },
      },
    ],
  });
  assert.equal(isBreakingCandidate(parsed[0]!), true);
  assert.equal(isBreakingCandidate(parsed[1]!), true);
  assert.equal(isBreakingCandidate(parsed[2]!), false);
});

test('the list stops at four stories', () => {
  const stories = selectBreaking(
    [
      item({ title: 'Shooting reported in Austin', published: '2026-12-04T17:50:00Z', url: 'https://www.kxan.com/news/a' }),
      item({ title: 'Crash closes a Houston freeway', published: '2026-12-04T17:40:00Z', url: 'https://www.kxan.com/news/b' }),
      item({ title: 'Flooding hits Dallas after the storm', published: '2026-12-04T17:30:00Z', url: 'https://www.kxan.com/news/c' }),
      item({ title: 'Wildfire burns near El Paso', published: '2026-12-04T17:20:00Z', url: 'https://www.kxan.com/news/d' }),
      item({ title: 'Explosion reported in Waco', published: '2026-12-04T17:10:00Z', url: 'https://www.kxan.com/news/e' }),
    ],
    now,
  );
  assert.equal(stories.length, 4);
  assert.equal(stories.some((story) => story.title.includes('Waco')), false);
});

test('fewer than four fresh stories are filled from the 12-hour window', () => {
  const stories = selectBreaking(
    [
      item({ title: 'Governor orders evacuations along the coast', published: '2026-12-04T17:40:00Z', outlet: 'Office of the Texas Governor', url: 'https://gov.texas.gov/news/post/evac' }),
      item({ title: 'Shooting reported in downtown Houston', published: '2026-12-04T17:10:00Z', url: 'https://www.click2houston.com/news/shooting' }),
      item({ title: 'Wildfire forces families out near San Antonio', published: '2026-12-04T15:20:00Z', url: 'https://www.ksat.com/news/wildfire' }),
      item({ title: 'Power outage hits Dallas after the storm', published: '2026-12-04T10:00:00Z', url: 'https://www.kxan.com/news/outage' }),
      item({ title: 'Arrest made in last week crash', published: '2026-12-03T20:00:00Z', url: 'https://www.kxan.com/news/old' }),
      item({ title: 'John Bolton sentenced after the shooting scare', published: '2026-12-04T17:50:00Z', url: 'https://www.kxan.com/news/bolton' }),
    ],
    now,
  );
  assert.deepEqual(stories.map((story) => story.title), [
    'Governor orders evacuations along the coast',
    'Shooting reported in downtown Houston',
    'Wildfire forces families out near San Antonio',
    'Power outage hits Dallas after the storm',
  ]);
});

test('an active warning stays after its sent time is older than 12 hours', () => {
  const stories = selectBreaking(
    [
      item({
        title: 'Flood Warning for Nacogdoches and Rusk counties',
        published: '2026-12-03T14:14:00Z',
        expires: '2026-12-06T00:00:00Z',
        outlet: 'National Weather Service',
        url: 'https://api.weather.gov/alerts/flood',
        severity: 'Severe',
        event: 'Flood Warning',
      }),
    ],
    now,
  );
  assert.equal(stories.length, 1);
});

test('the same Montgomery County shooting is listed once', () => {
  const stories = selectBreaking(
    [
      item({ title: 'Multiple deputies injured during barricade situation in Montgomery County, suspect killed', published: '2026-12-04T17:00:00Z', outlet: 'KSAT', url: 'https://www.ksat.com/news/deputies' }),
      item({ title: 'Multiple officers injured following shooting at Artavia neighborhood in Montgomery County', published: '2026-12-04T16:30:00Z', outlet: 'KXAN', url: 'https://www.kxan.com/news/officers' }),
    ],
    now,
  );
  assert.deepEqual(stories.map((story) => story.outlet), ['KSAT']);
});

test('a featured fugitive post is not breaking', () => {
  assert.equal(isBreakingCandidate(item({
    title: 'Killeen Sex Offender Named December Featured Fugitive',
    published: '2026-12-04T18:00:00Z',
    outlet: 'Texas DPS',
    url: 'https://www.dps.texas.gov/news/fugitive',
  })), false);
});

test('fewer than three fresh stories widen the window to 12 hours', () => {
  const stories = selectBreaking(
    [
      item({ title: 'Explosion reported at a Houston plant', published: '2026-12-04T17:00:00Z', url: 'https://www.click2houston.com/news/explosion' }),
      item({ title: 'Flooding closes roads in East Texas', published: '2026-12-04T08:00:00Z', url: 'https://www.kxan.com/news/flood' }),
    ],
    now,
  );
  assert.equal(stories.length, 2);
  assert.equal(stories[1]?.title, 'Flooding closes roads in East Texas');
});

test('similar headlines from two outlets collapse to the newest', () => {
  assert.equal(
    sameStory(
      'Fatal crash closes SH 71 east of Bastrop',
      'Fatal crash closes SH 71 east of Bastrop after the wreck',
    ),
    true,
  );
  const stories = selectBreaking(
    [
      item({ title: 'Fatal crash closes SH 71 east of Bastrop', published: '2026-12-04T16:00:00Z', outlet: 'KXAN', url: 'https://www.kxan.com/news/crash' }),
      item({ title: 'Fatal crash closes SH 71 east of Bastrop after the wreck', published: '2026-12-04T17:00:00Z', outlet: 'KUT', url: 'https://www.kut.org/news/crash' }),
    ],
    now,
  );
  assert.deepEqual(stories.map((story) => story.outlet), ['KUT']);
});

test('blocked outlets never qualify', () => {
  assert.equal(allowedStoryUrl('https://www.kvue.com/story'), false);
  assert.equal(allowedStoryUrl('https://smithvilletexasnews.com/story'), false);
  assert.deepEqual(selectBreaking([
    item({ title: 'Shooting in Austin', published: '2026-12-04T17:00:00Z', url: 'https://www.kvue.com/shooting' }),
  ], now), []);
});

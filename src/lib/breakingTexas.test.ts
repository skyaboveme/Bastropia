import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allowedStoryUrl,
  BREAKING_CACHE_SECONDS,
  BREAKING_SIGNALS,
  BREAKING_WINDOW_MS,
  isBreakingCandidate,
  decodeFeedText,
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

test('feed text decodes html entities before it is shown', () => {
  assert.equal(decodeFeedText("&#039;Serious&#039; &amp; &#8220;road&#8221; &#8217; &quot;closed&quot;"), `'Serious' & “road” ’ "closed"`);
  assert.equal(decodeFeedText('&amp;#039;Serious&amp;#039;'), "'Serious'");
  const encoded = `<?xml version="1.0"?>
<rss><channel>
<item>
  <title>&#039;Serious&#039; crash closes SH 71</title>
  <link>https://www.kxan.com/news/serious-crash</link>
  <pubDate>Fri, 04 Dec 2026 16:40:00 GMT</pubDate>
</item>
</channel></rss>`;
  const parsed = parseRssItems(encoded, 'KXAN', 'https://www.kxan.com/feed/');
  assert.equal(parsed[0]?.title, "'Serious' crash closes SH 71");
  assert.deepEqual(selectBreaking(parsed, now).map((story) => story.title), ["'Serious' crash closes SH 71"]);
});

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

test('the cache is at most 10 minutes and the window is 2 hours', () => {
  assert.equal(BREAKING_WINDOW_MS, 2 * 60 * 60 * 1000);
  assert.ok(BREAKING_CACHE_SECONDS <= 10 * 60);
  assert.ok(BREAKING_SIGNALS.includes('breaking'));
  assert.ok(BREAKING_SIGNALS.includes('wildfire'));
});

test('nws keeps the named warnings, not a flood warning or a fog advisory', () => {
  const parsed = parseNwsAlerts({
    features: [
      {
        id: 'https://api.weather.gov/alerts/tornado',
        properties: { headline: 'Tornado Warning', event: 'Tornado Warning', severity: 'Severe', sent: '2026-12-04T17:00:00Z' },
      },
      {
        id: 'https://api.weather.gov/alerts/flood',
        properties: { headline: 'Flood Warning', event: 'Flood Warning', severity: 'Moderate', sent: '2026-12-04T16:00:00Z' },
      },
      {
        id: 'https://api.weather.gov/alerts/fog',
        properties: { headline: 'Dense Fog Advisory', event: 'Dense Fog Advisory', severity: 'Moderate', sent: '2026-12-04T17:30:00Z' },
      },
    ],
  });
  assert.equal(isBreakingCandidate(parsed[0]!), true);
  assert.equal(isBreakingCandidate(parsed[1]!), false);
  assert.equal(isBreakingCandidate(parsed[2]!), false);
});

test('the list stops at four stories', () => {
  const stories = selectBreaking(
    [
      item({ title: 'BREAKING: Active shooter reported in Austin', published: '2026-12-04T17:50:00Z', url: 'https://www.kxan.com/news/a' }),
      item({ title: 'Crash closes a Houston freeway', published: '2026-12-04T17:40:00Z', url: 'https://www.kxan.com/news/b' }),
      item({ title: 'Flash Flood Warning for Dallas County', published: '2026-12-04T17:30:00Z', url: 'https://www.kxan.com/news/c' }),
      item({ title: 'Wildfire burns near El Paso', published: '2026-12-04T17:20:00Z', url: 'https://www.kxan.com/news/d' }),
      item({ title: 'Just in: lockdown at a Waco school', published: '2026-12-04T17:10:00Z', url: 'https://www.kxan.com/news/e' }),
    ],
    now,
  );
  assert.equal(stories.length, 4);
  assert.equal(stories.some((story) => story.title.includes('Waco')), false);
});

test('stories older than two hours stay out, including ordinary news', () => {
  const stories = selectBreaking(
    [
      item({ title: 'Governor orders evacuations along the coast', published: '2026-12-04T17:40:00Z', outlet: 'Office of the Texas Governor', url: 'https://gov.texas.gov/news/post/evac' }),
      item({ title: 'Shooting reported in downtown Houston', published: '2026-12-04T17:10:00Z', url: 'https://www.click2houston.com/news/shooting' }),
      item({ title: 'Wildfire forces families out near San Antonio', published: '2026-12-04T15:20:00Z', url: 'https://www.ksat.com/news/wildfire' }),
      item({ title: 'Power outage hits Dallas after the storm', published: '2026-12-04T10:00:00Z', url: 'https://www.kxan.com/news/outage' }),
      item({ title: 'Council previews the business agenda', published: '2026-12-04T17:50:00Z', url: 'https://www.kxan.com/news/agenda', categories: ['Business'] }),
      item({ title: 'Opinion: the wildfire response was slow', published: '2026-12-04T17:45:00Z', url: 'https://www.kxan.com/news/opinion', categories: ['Opinion'] }),
    ],
    now,
  );
  assert.deepEqual(stories.map((story) => story.title), [
    'Governor orders evacuations along the coast',
  ]);
});

test('an active warning older than two hours is dropped', () => {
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
  assert.equal(stories.length, 0);
});

test('the same Montgomery County alert is listed once', () => {
  const stories = selectBreaking(
    [
      item({ title: 'Active shooter during a lockdown in Montgomery County, suspect killed', published: '2026-12-04T17:00:00Z', outlet: 'KSAT', url: 'https://www.ksat.com/news/deputies' }),
      item({ title: 'Officers respond to an active shooter lockdown in Montgomery County', published: '2026-12-04T16:30:00Z', outlet: 'KXAN', url: 'https://www.kxan.com/news/officers' }),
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

test('a headline with no parseable date is dropped', () => {
  assert.deepEqual(selectBreaking([
    item({ title: 'BREAKING: Highway closed in Austin', published: '' }),
    item({ title: 'BREAKING: Highway closed in Austin', published: 'not a date' }),
  ], now), []);
});

test('a dedicated breaking feed can qualify without a keyword', () => {
  const stories = selectBreaking([
    item({ title: 'Capitol bureau note', published: '2026-12-04T17:30:00Z', breakingFeed: true }),
  ], now);
  assert.equal(stories.length, 1);
});

test('sports results and features are not breaking', () => {
  assert.equal(isBreakingCandidate(item({
    title: 'Bastrop wins the playoff game',
    published: '2026-12-04T17:30:00Z',
    categories: ['Sports'],
  })), false);
  assert.equal(isBreakingCandidate(item({
    title: 'Feature: a look at the wildfire season',
    published: '2026-12-04T17:30:00Z',
    categories: ['Features'],
  })), false);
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

test('a highway shut down in the last two hours qualifies', () => {
  const stories = selectBreaking([
    item({ title: 'Portion of I-45 North was shut down after a vehicle fire', published: '2026-12-04T17:00:00Z', url: 'https://www.click2houston.com/news/i45' }),
  ], now);
  assert.equal(stories.length, 1);
});

test('blocked outlets never qualify', () => {
  assert.equal(allowedStoryUrl('https://www.kvue.com/story'), false);
  assert.equal(allowedStoryUrl('https://smithvilletexasnews.com/story'), false);
  assert.equal(allowedStoryUrl('https://communityimpact.com/bastrop-cedar-creek/business/story/'), false);
  assert.deepEqual(selectBreaking([
    item({ title: 'Shooting in Austin', published: '2026-12-04T17:00:00Z', url: 'https://www.kvue.com/shooting' }),
  ], now), []);
});

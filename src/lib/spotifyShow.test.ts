import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSpotifyShow,
  clearSpotifyShowCache,
  formatDuration,
  isoDuration,
  loadSpotifyShow,
  metaDescription,
  parseSpotifyEpisodeLinks,
  parseSpotifyRss,
  spotifyEpisodeUrl,
  spotifySeriesNode,
  SPOTIFY_SHOW_URL,
} from './spotifyShow.ts';

const RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
  <channel>
    <title><![CDATA[Bastropia]]></title>
    <description><![CDATA[Bastropia Daily is the quick daily news update for Bastrop County, Texas, from Bastropia.com.]]></description>
    <itunes:owner><itunes:email>owner@example.test</itunes:email></itunes:owner>
    <item>
      <title><![CDATA[Bastropia Daily | Saturday, Nov. 28, 2026]]></title>
      <description><![CDATA[<p>Weekend update.</p><p><br></p><p>Watch more at https://bastropia.com/</p>]]></description>
      <pubDate>Sat, 28 Nov 2026 18:00:00 GMT</pubDate>
      <guid>saturday</guid>
      <itunes:duration>00:02:02</itunes:duration>
      <link>https://podcasters.spotify.com/pod/show/example/episodes/saturday</link>
    </item>
    <item>
      <title><![CDATA[Bastropia Daily | Sunday, Nov. 29, 2026]]></title>
      <description><![CDATA[<p>Sunday weather &amp; church events.</p>]]></description>
      <pubDate>Sun, 29 Nov 2026 20:38:42 GMT</pubDate>
      <guid>sunday</guid>
      <itunes:duration>00:01:40</itunes:duration>
    </item>
  </channel>
</rss>`;

const SHOW_HTML = `
<a href="/episode/0Jgcpb6Q5MqBHRmMBOOYGZ"><h4 data-testid="episodeTitle"><span aria-label="New episode"></span>Bastropia Daily | Sunday, Nov. 29, 2026</h4></a>
<a href="/episode/1XhQUwtxy6BMbjJFMgyTYx"><h4 data-testid="episodeTitle">Bastropia Daily | Saturday, Nov. 28, 2026</h4></a>
`;

test('duration labels skip zero units', () => {
  assert.equal(formatDuration(100), '1 min 40 sec');
  assert.equal(formatDuration(122), '2 min 2 sec');
  assert.equal(formatDuration(60), '1 min');
  assert.equal(formatDuration(3723), '1 hr 2 min 3 sec');
  assert.equal(formatDuration(0), '');
  assert.equal(isoDuration(100), 'PT1M40S');
});

test('the feed lists real episodes newest first', () => {
  const parsed = parseSpotifyRss(RSS);
  assert.ok(parsed);
  assert.equal(parsed.title, 'Bastropia');
  assert.equal(parsed.episodes.length, 2);
  assert.equal(parsed.episodes[0].title, 'Bastropia Daily | Sunday, Nov. 29, 2026');
  assert.equal(parsed.episodes[0].dateLabel, 'Sunday, November 29, 2026');
  assert.equal(parsed.episodes[0].duration, '1 min 40 sec');
  assert.equal(parsed.episodes[0].paragraphs[0], 'Sunday weather & church events.');
  assert.equal(parsed.episodes[1].duration, '2 min 2 sec');
  assert.deepEqual(parsed.episodes[1].paragraphs, ['Weekend update.', 'Watch more at https://bastropia.com/']);
  assert.equal(JSON.stringify(parsed).includes('owner@example.test'), false);
});

test('a title match opens that episode and a miss opens the show', () => {
  const links = parseSpotifyEpisodeLinks(SHOW_HTML);
  assert.equal(links.get('Bastropia Daily | Sunday, Nov. 29, 2026'), '0Jgcpb6Q5MqBHRmMBOOYGZ');
  assert.equal(links.get('Bastropia Daily | Saturday, Nov. 28, 2026'), '1XhQUwtxy6BMbjJFMgyTYx');
  const show = buildSpotifyShow(RSS, SHOW_HTML);
  assert.ok(show);
  assert.equal(show.episodes[0].href, 'https://open.spotify.com/episode/0Jgcpb6Q5MqBHRmMBOOYGZ');
  assert.equal(show.episodes[1].href, 'https://open.spotify.com/episode/1XhQUwtxy6BMbjJFMgyTYx');
  const unmatched = buildSpotifyShow(RSS, '');
  assert.equal(unmatched?.episodes[0].href, SPOTIFY_SHOW_URL);
  assert.equal(spotifyEpisodeUrl('not-an-id'), SPOTIFY_SHOW_URL);
});

test('garbage and a too-long description stay honest', () => {
  assert.equal(parseSpotifyRss('<html>log in</html>'), null);
  assert.equal(buildSpotifyShow('nope'), null);
  const long = 'Bastropia Daily is the quick daily news update for Bastrop County, Texas, from Bastropia.com. In about two minutes you get local weather, events, and the rest of the county.';
  const meta = metaDescription(long);
  assert.ok(meta.length <= 160);
  assert.ok(meta.endsWith('…'));
  assert.equal(meta.startsWith('Bastropia Daily'), true);
});

test('schema names the show and the episodes that were parsed', () => {
  const show = buildSpotifyShow(RSS, SHOW_HTML);
  assert.ok(show);
  const node = spotifySeriesNode(show);
  assert.equal(node['@type'], 'PodcastSeries');
  assert.equal(node.url, 'https://bastropia.com/spotify');
  assert.equal(node.sameAs[0], SPOTIFY_SHOW_URL);
  assert.equal(node.episode?.[0].name, 'Bastropia Daily | Sunday, Nov. 29, 2026');
  assert.equal(node.episode?.[0].url, 'https://open.spotify.com/episode/0Jgcpb6Q5MqBHRmMBOOYGZ');
  assert.equal(node.episode?.[0].timeRequired, 'PT1M40S');
});

test('a failed fetch does not invent episodes', async () => {
  clearSpotifyShowCache();
  const show = await loadSpotifyShow(async () => new Response('no', { status: 503 }));
  assert.equal(show, null);
  clearSpotifyShowCache();
});

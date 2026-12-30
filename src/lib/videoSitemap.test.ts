import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EXCLUDED_SITEMAP_VIDEO_IDS,
  mergeChannelVideos,
  parseChannelSitemapEntries,
  readChannelSitemapFeed,
  renderVideoSitemap,
  type VideoSitemapItem,
} from './videoSitemap.ts';

const christmasBreakId = 'bEjVzkcaWQ8';

function item(overrides: Partial<VideoSitemapItem> & Pick<VideoSitemapItem, 'pagePath' | 'title'>): VideoSitemapItem {
  return {
    description: `${overrides.title}. A Bastropia video.`,
    thumbnail: 'https://i.ytimg.com/vi/Teuiv_d6hm8/hqdefault.jpg',
    publicationDate: new Date('2026-12-21T12:30:00Z'),
    youtubeId: 'Teuiv_d6hm8',
    ...overrides,
  };
}

function locs(xml: string) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
}

function videoBlocks(xml: string) {
  return [...xml.matchAll(/<video:video>([\s\S]*?)<\/video:video>/g)].map((match) => match[1]);
}

function tag(block: string, name: string) {
  return block.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1]?.trim() ?? '';
}

const channelFeed = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <yt:videoId>0hKxRG-OZVM</yt:videoId>
    <title>TCEQ Power Plant Deadline &amp; Smithville SH 95 | Bastropia Daily</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=0hKxRG-OZVM"/>
    <published>2026-12-28T15:20:07+00:00</published>
    <media:group>
      <media:thumbnail url="https://i1.ytimg.com/vi/0hKxRG-OZVM/hqdefault.jpg" width="480" height="360"/>
      <media:description>Monday briefing for Bastrop County.</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>-s2s2SljK6Y</yt:videoId>
    <title>TCEQ Power Plant Deadline &amp; Smithville SH 95 #Shorts</title>
    <link rel="alternate" href="https://www.youtube.com/shorts/-s2s2SljK6Y"/>
    <published>2026-12-28T15:16:48+00:00</published>
    <media:group>
      <media:thumbnail url="https://i2.ytimg.com/vi/-s2s2SljK6Y/hqdefault.jpg" width="480" height="360"/>
      <media:description>Daily in 30 seconds for Monday.</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>R7LhyxQRY2I</yt:videoId>
    <title>Camp Swift, Texas: Small Towns of Bastrop County #Shorts</title>
    <link rel="alternate" href="https://www.youtube.com/shorts/R7LhyxQRY2I"/>
    <published>2026-12-24T17:28:37+00:00</published>
    <media:group>
      <media:thumbnail url="https://i3.ytimg.com/vi/R7LhyxQRY2I/hqdefault.jpg" width="480" height="360"/>
      <media:description>Camp Swift Small Towns Short.</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>${christmasBreakId}</yt:videoId>
    <title>Bastropia Daily: On Christmas Break (Dec. 22 – Jan. 1)</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=${christmasBreakId}"/>
    <published>2026-12-22T18:32:58+00:00</published>
    <media:group>
      <media:thumbnail url="https://i4.ytimg.com/vi/${christmasBreakId}/hqdefault.jpg" width="480" height="360"/>
      <media:description>Christmas break notice.</media:description>
    </media:group>
  </entry>
  <entry>
    <yt:videoId>Teuiv_d6hm8</yt:videoId>
    <title>SH 71's Last Traffic Lights in Bastrop County #Shorts</title>
    <link rel="alternate" href="https://www.youtube.com/shorts/Teuiv_d6hm8"/>
    <published>2026-12-21T21:13:35+00:00</published>
    <media:group>
      <media:thumbnail url="https://i.ytimg.com/vi/Teuiv_d6hm8/hqdefault.jpg" width="480" height="360"/>
      <media:description>SH 71 story clip.</media:description>
    </media:group>
  </entry>
</feed>`;

test('the video sitemap uses the Google video namespace and a Bastropia page URL', () => {
  const xml = renderVideoSitemap([
    item({
      pagePath: '/news/sh-71-story',
      title: 'SH 71 overpass',
      description: 'TxDOT posted bids for the Pope Bend overpass.',
    }),
  ]);
  assert.match(xml, /xmlns:video="http:\/\/www.google.com\/schemas\/sitemap-video\/1.1"/);
  assert.match(xml, /<loc>https:\/\/bastropia.com\/news\/sh-71-story<\/loc>/);
  assert.match(xml, /<video:player_loc>https:\/\/www.youtube-nocookie.com\/embed\/Teuiv_d6hm8\?rel=0<\/video:player_loc>/);
  assert.match(xml, /<video:title>SH 71 overpass<\/video:title>/);
});

test('videos that share a page are grouped under one loc and duplicate players are dropped', () => {
  const xml = renderVideoSitemap([
    item({
      pagePath: '/videos',
      title: 'Daily episode',
      youtubeId: '0hKxRG-OZVM',
      thumbnail: 'https://i.ytimg.com/vi/0hKxRG-OZVM/hqdefault.jpg',
    }),
    item({
      pagePath: '/videos',
      title: 'Daily episode again',
      youtubeId: '0hKxRG-OZVM',
      thumbnail: 'https://i.ytimg.com/vi/0hKxRG-OZVM/hqdefault.jpg',
    }),
    item({
      pagePath: '/videos',
      title: 'Christmas Day Daily',
      youtubeId: 'EDsv4gE8GBk',
      thumbnail: 'https://i.ytimg.com/vi/EDsv4gE8GBk/hqdefault.jpg',
    }),
    item({
      pagePath: '/news/sh-71-story',
      title: 'SH 71 overpass',
    }),
  ]);
  const pageLocs = locs(xml);
  assert.deepEqual(pageLocs, ['https://bastropia.com/videos', 'https://bastropia.com/news/sh-71-story']);
  assert.equal(new Set(pageLocs).size, pageLocs.length);
  assert.equal(videoBlocks(xml).length, 3);
  assert.equal((xml.match(/<url>/g) ?? []).length, 2);
});

test('every video entry has the required Google fields and valid sitemap markup', () => {
  const xml = renderVideoSitemap([
    item({
      pagePath: '/videos',
      title: 'Daily episode',
      youtubeId: '0hKxRG-OZVM',
      thumbnail: 'https://i.ytimg.com/vi/0hKxRG-OZVM/hqdefault.jpg',
    }),
    {
      pagePath: '/news/spacex-garage',
      title: 'SpaceX garage reel',
      description: 'A hosted Bastropia reel.',
      thumbnail: 'https://media.bastropia.com/posters/story-videos/spacex-garage.jpg',
      publicationDate: new Date('2026-12-20T12:30:00Z'),
      contentUrl: 'https://media.bastropia.com/shows/story-videos/spacex-garage-reel.mp4',
    },
    item({
      pagePath: '/videos',
      title: '   ',
      youtubeId: 'EDsv4gE8GBk',
    }),
  ]);
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<urlset[\s\S]*<\/urlset>/);
  assert.equal(locs(xml).length, new Set(locs(xml)).size);
  for (const block of videoBlocks(xml)) {
    assert.ok(tag(block, 'video:thumbnail_loc'));
    assert.ok(tag(block, 'video:title'));
    assert.ok(tag(block, 'video:description'));
    assert.ok(tag(block, 'video:publication_date'));
    assert.ok(tag(block, 'video:player_loc') || tag(block, 'video:content_loc'));
  }
  assert.equal(videoBlocks(xml).length, 2);
});

test('channel feed parsing keeps title, description, thumbnail, and publish date', () => {
  const entries = parseChannelSitemapEntries(channelFeed);
  assert.equal(entries[0]?.videoId, '0hKxRG-OZVM');
  assert.equal(entries[0]?.title, 'TCEQ Power Plant Deadline & Smithville SH 95 | Bastropia Daily');
  assert.equal(entries[0]?.description, 'Monday briefing for Bastrop County.');
  assert.equal(entries[0]?.thumbnail, 'https://i1.ytimg.com/vi/0hKxRG-OZVM/hqdefault.jpg');
  assert.equal(entries[0]?.published, '2026-12-28T15:20:07+00:00');
});

test('newest channel videos are merged onto a playable page and the Christmas break notice is excluded', () => {
  assert.equal(EXCLUDED_SITEMAP_VIDEO_IDS.has(christmasBreakId), true);
  const existing = [
    item({
      pagePath: '/news/sh-71-bastrop-county-overpasses-pope-bend-bids-tucker-hill-fm-1209-dec-21-2026',
      title: 'SH 71 overpass',
    }),
  ];
  const merged = mergeChannelVideos(existing, parseChannelSitemapEntries(channelFeed), [
    {
      id: 'sh-71-bastrop-county-overpasses-pope-bend-bids-tucker-hill-fm-1209-dec-21-2026',
      youtube: 'Teuiv_d6hm8',
    },
    {
      id: 'small-towns-bastrop-county-camp-swift-texas-guide',
      youtube: undefined,
    },
  ]);
  const ids = merged.map((row) => row.youtubeId).filter(Boolean);
  assert.equal(ids.includes(christmasBreakId), false);
  assert.equal(ids.filter((id) => id === 'Teuiv_d6hm8').length, 1);

  const daily = merged.find((row) => row.youtubeId === '0hKxRG-OZVM');
  const dailyShort = merged.find((row) => row.youtubeId === '-s2s2SljK6Y');
  const campSwift = merged.find((row) => row.youtubeId === 'R7LhyxQRY2I');
  assert.equal(daily?.pagePath, '/');
  assert.equal(dailyShort?.pagePath, '/tv');
  assert.equal(campSwift?.pagePath, '/');
  assert.ok(daily?.description.trim());
  assert.ok(campSwift?.thumbnail.trim());

  const xml = renderVideoSitemap(merged);
  assert.equal(xml.includes(christmasBreakId), false);
  assert.equal(locs(xml).length, new Set(locs(xml)).size);
});

test('a failed or empty channel fetch leaves the existing sitemap items unchanged', async () => {
  const failed = await readChannelSitemapFeed(async () => {
    throw new Error('offline');
  });
  assert.deepEqual(failed, []);

  const timedOut = await readChannelSitemapFeed(async () => new Response('nope', { status: 429 }));
  assert.deepEqual(timedOut, []);
});

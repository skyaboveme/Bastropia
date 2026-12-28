import assert from 'node:assert/strict';
import test from 'node:test';
import { renderVideoSitemap } from './videoSitemap.ts';

test('the video sitemap uses the Google video namespace and a Bastropia page URL', () => {
  const xml = renderVideoSitemap([
    {
      pagePath: '/news/sh-71-story',
      title: 'SH 71 overpass',
      description: 'TxDOT posted bids for the Pope Bend overpass.',
      thumbnail: 'https://i.ytimg.com/vi/Teuiv_d6hm8/hqdefault.jpg',
      publicationDate: new Date('2026-12-21T12:30:00Z'),
      youtubeId: 'Teuiv_d6hm8',
    },
  ]);
  assert.match(xml, /xmlns:video="http:\/\/www.google.com\/schemas\/sitemap-video\/1.1"/);
  assert.match(xml, /<loc>https:\/\/bastropia.com\/news\/sh-71-story<\/loc>/);
  assert.match(xml, /<video:player_loc>https:\/\/www.youtube-nocookie.com\/embed\/Teuiv_d6hm8\?rel=0<\/video:player_loc>/);
  assert.match(xml, /<video:title>SH 71 overpass<\/video:title>/);
});

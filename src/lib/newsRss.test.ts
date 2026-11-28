import assert from 'node:assert/strict';
import test from 'node:test';
import { feedTowns, markdownToHtml, renderNewsRss, xmlWellFormed, type RssItem } from './newsRss.ts';

test('story markdown becomes HTML and drops MDX components', () => {
  const html = markdownToHtml(`import StatBox from '../../components/StatBox.astro';

After eight years, the bridge reopens.

The work includes:

- A new deck
- New railings

<StatBox
  value="$11 million"
  label="cost"
/>

**Thursday** is the day. See [the city](https://example.com/city).
`);
  assert.match(html, /<p>After eight years, the bridge reopens\.<\/p>/);
  assert.match(html, /<ul><li>A new deck<\/li><li>New railings<\/li><\/ul>/);
  assert.match(html, /<strong>Thursday<\/strong>/);
  assert.match(html, /<a href="https:\/\/example\.com\/city">the city<\/a>/);
  assert.equal(html.includes('StatBox'), false);
  assert.equal(html.includes('import '), false);
});

test('a story feed is RSS 2.0 with full text, an author, and a lead image', () => {
  const item: RssItem = {
    title: 'Bridge opens',
    link: 'https://bastropia.com/news/bridge',
    description: 'The bridge opens after repairs.',
    html: '<p>The bridge opens after repairs. Walkers can cross on Thursday.</p>',
    date: new Date('2026-11-20T12:00:00Z'),
    author: 'Ben Caxton',
    categories: ['Bastrop', 'bridges'],
    imageUrl: 'https://bastropia.com/brand/og.png',
    imageType: 'image/png',
    imageLength: 1200,
    width: 1200,
    height: 630,
  };
  const xml = renderNewsRss(
    {
      title: 'Bastropia stories',
      link: 'https://bastropia.com/news',
      self: 'https://bastropia.com/news/rss.xml',
      description: 'Stories from the Bastropia desk.',
    },
    [item],
  );
  assert.equal(xmlWellFormed(xml), true);
  assert.match(xml, /<rss version="2\.0"/);
  assert.match(xml, /xmlns:content="http:\/\/purl\.org\/rss\/1\.0\/modules\/content\/"/);
  assert.match(xml, /<content:encoded><!\[CDATA\[<p>The bridge opens after repairs\./);
  assert.match(xml, /<author>news@bastropia\.com \(Ben Caxton\)<\/author>/);
  assert.match(xml, /<dc:creator><!\[CDATA\[Ben Caxton\]\]><\/dc:creator>/);
  assert.match(xml, /<category>Bastrop<\/category><category>bridges<\/category>/);
  assert.match(xml, /<pubDate>Fri, 20 Nov 2026/);
  assert.match(xml, /<enclosure url="https:\/\/bastropia\.com\/brand\/og\.png" length="1200" type="image\/png" \/>/);
  assert.match(xml, /<media:content url="https:\/\/bastropia\.com\/brand\/og\.png" medium="image" type="image\/png" width="1200" height="630" \/>/);
});

test('named towns always have a feed, and another town needs several stories', () => {
  const places = ['Bastrop', 'Bastrop', 'Elgin', 'Smithville', 'Cedar Creek', 'Cedar Creek', 'Cedar Creek', 'Paige'];
  const slugs = feedTowns(places).map((town) => town.slug);
  assert.deepEqual(slugs, ['bastrop', 'elgin', 'smithville', 'cedar-creek']);
});

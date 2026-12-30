import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const pages = [
  'weather',
  'rain',
  'pollen',
  'sky',
  'burn-ban',
  'gas',
  'scores',
  'schools',
  'metrics',
  'now',
  'traffic',
  'cattle',
  'lottery',
  'movies',
  'roads',
  'alerts',
  'videos',
];

function readPage(name: string) {
  return readFileSync(new URL(`../pages/${name}.astro`, import.meta.url), 'utf8');
}

test('utility pages use a compact heading and keep SEO copy on the page', () => {
  for (const name of pages) {
    const source = readPage(name);
    assert.doesNotMatch(source, /<PageHead/, `${name} still uses PageHead`);
    assert.match(source, /<h1[\s>]|CompactHead/, `${name} is missing an h1`);
    assert.doesNotMatch(source, /prefers-color-scheme:\s*dark/, `${name} added dark mode`);
    assert.doesNotMatch(source, /instagram/i, `${name} added Instagram`);
  }
});

test('pages that moved a dek keep that copy below the live content', () => {
  const moved = {
    rain: 'Totals from LCRA rain gauges',
    sky: 'Stars, planets, the Moon',
    gas: 'Regular unleaded at',
    schools: 'Each line is what that district',
    metrics: 'Sunrise, the lake, the Colorado River',
    now: 'The numbers from the top of every page',
    cattle: 'Inventory, cows, prices, and slaughter',
    movies: 'Showtimes at Film Alley Bastrop',
    roads: 'A closure or a crash is listed first',
    alerts: 'School delayed. Burn ban on.',
    videos: 'The player opens on the newest Bastropia Daily episode',
    scores: 'Bastrop County high school scores, game videos',
  };
  for (const [name, phrase] of Object.entries(moved)) {
    const source = readPage(name);
    assert.match(source, new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(source, /PageNote|About this page/);
  }
});

test('the page heading class does not reuse the sticky site compact bar', () => {
  const head = readFileSync(new URL('../components/CompactHead.astro', import.meta.url), 'utf8');
  assert.match(head, /class="page-compact wrap"/);
  assert.doesNotMatch(head, /class="compact-head/);
});

test('videos keeps the Spotify link and does not restore the tall intro', () => {
  const videos = readPage('videos');
  assert.match(videos, /CompactHead title="Bastrop on video"/);
  assert.match(videos, /href="\/spotify"/);
  assert.match(videos, /WatchBoard/);
  assert.doesNotMatch(videos, /DailyFeature/);
  assert.doesNotMatch(videos, /lede=/);
  assert.doesNotMatch(videos, /Latest episode/);
});

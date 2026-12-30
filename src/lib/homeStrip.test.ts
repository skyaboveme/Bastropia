import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const strip = readFileSync(new URL('../components/TodayStrip.astro', import.meta.url), 'utf8');
const hub = readFileSync(new URL('../components/ChristmasHub.astro', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles/global.css', import.meta.url), 'utf8');

test('the homepage weather card shows every strip town as a compact tile', () => {
  assert.match(strip, /Bastrop', 'Elgin', 'Smithville', 'Paige'/);
  assert.match(strip, /class:list=\{\['wx-tile'/);
  assert.match(strip, /See Forecast/);
  assert.match(strip, /H \$\{day\.high\}/);
  assert.match(strip, /L \$\{day\.low\}/);
  assert.doesNotMatch(strip, /ScrollRow/);
  assert.doesNotMatch(strip, /wx-slide/);
});

test('desktop weather tiles stretch to fill the card instead of sitting in a centered band', () => {
  assert.match(css, /\.home-info \.wx-tiles \{[^}]*align-content:\s*stretch/);
  assert.doesNotMatch(css, /\.home-info \.wx-tiles \{ align-content: center; \}/);
  assert.match(css, /@media \(min-width: 800px\) \{[\s\S]*\.home-info \.wx-tiles \{[\s\S]*grid-template-rows:\s*minmax\(0,\s*1fr\)/);
  assert.match(css, /@media \(min-width: 800px\) \{[\s\S]*\.home-info \.wx-tile \{[\s\S]*align-content:\s*space-evenly/);
  assert.match(css, /@media \(max-width: 520px\) \{[\s\S]*\.wx-tile \.wx-temp \{ font-size: 1\.2rem; \}/);
});

test('the homepage events card lists three upcoming rows and keeps the add button in the header', () => {
  assert.match(strip, /slice\(0, 3\)/);
  assert.match(strip, /class="up-row"/);
  assert.match(strip, /View All/);
  assert.match(strip, /Add an event/);
  assert.match(strip, /badge-featured/);
  assert.doesNotMatch(strip, /EventCredit/);
  assert.doesNotMatch(strip, /EventSlide/);
  assert.match(strip, /Bastrop County Calendar supplies the feed/);
});

test('the seasonal hub is a slim welcome strip with the three chips', () => {
  assert.match(hub, /Welcome 2027/);
  assert.match(hub, /christmas-hub-line/);
  assert.match(hub, /href="\/2026"/);
  assert.match(hub, /href="\/this-weekend"/);
  assert.match(hub, /href="\/events"/);
  assert.doesNotMatch(hub, /christmas-hub-status">/);
  assert.match(hub, /aria-label="New Year's 2027 in Bastrop"/);
});

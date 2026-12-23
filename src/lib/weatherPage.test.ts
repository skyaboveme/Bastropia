import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { weatherCopy } from './pageAnswers.ts';

const weather = readFileSync(new URL('../pages/weather.astro', import.meta.url), 'utf8');
const advisory = readFileSync(new URL('../components/WeatherAdvisory.astro', import.meta.url), 'utf8');

test('the weather page uses a town menu and keeps crawlable town links', () => {
  assert.match(weather, /<select id="weather-town" name="town" onchange="this.form.submit\(\)">/);
  assert.match(weather, /<form class="town-pick" method="get" action="\/weather">/);
  assert.match(weather, /CompactHead/);
  assert.match(weather, /<label for="weather-town">Town<\/label>/);
  assert.doesNotMatch(weather, /class="chip"/);
  assert.doesNotMatch(weather, /class="filter-row"/);
  assert.match(weather, /Weather by town/);
  assert.match(weather, /href=\{townHref\(name\)\}/);
  assert.match(weather, /name === 'Bastrop' \? '\/weather'/);
  assert.match(weather, /\/weather\?town=\$\{encodeURIComponent\(name\)\}/);
  assert.match(weather, /name === 'Bastrop' \? '' : name/);
  assert.match(weather, /Conditions at the county seat are not the conditions in Smithville or Cedar Creek/);
  assert.doesNotMatch(weather, /PageHead/);
  assert.match(weather, /Astro\.redirect\('\/weather', 301\)/);
});

test('freeze watches and weather advisories use the prominent advisory card', () => {
  assert.match(weather, /WeatherAdvisory/);
  assert.match(weather, /tone="freeze"/);
  assert.match(weather, /kicker="Freeze watch"/);
  assert.doesNotMatch(weather, /class="pill freeze-watch"/);
  assert.match(advisory, /weather-advisory/);
  assert.match(advisory, /role="status"/);
  assert.match(advisory, /is-freeze/);
  assert.match(advisory, /is-severe/);
});

test('weather town FAQ points at the menu and town links', () => {
  const copy = weatherCopy(null, [], new Date('2026-12-02T18:00:00Z'));
  const faq = copy.faqs.find((item) => item.q === 'Is the weather different in Smithville or Cedar Creek?');
  assert.ok(faq);
  assert.match(faq.a, /town menu/);
  assert.match(faq.a, /town weather links/);
  assert.doesNotMatch(faq.a, /town buttons/);
});

test('weather page stays light-only and does not add Instagram', () => {
  assert.doesNotMatch(`${weather}\n${advisory}`, /prefers-color-scheme:\s*dark/);
  assert.doesNotMatch(`${weather}\n${advisory}`, /instagram/i);
});

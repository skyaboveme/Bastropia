import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { weatherGraphic, weatherGraphicKinds, type WeatherGraphicKind } from './weatherGraphic.ts';

const kinds = new Set<WeatherGraphicKind>(weatherGraphicKinds);

function graphic(code: number, extra: { isDay?: boolean; wind?: number; temp?: number } = {}) {
  return weatherGraphic({ code, isDay: extra.isDay ?? true, wind: extra.wind ?? 5, temp: extra.temp ?? 60 });
}

test('every mapped graphic is one of the supported kinds', () => {
  const samples = [
    graphic(0),
    graphic(0, { isDay: false }),
    graphic(2),
    graphic(3),
    graphic(45),
    graphic(63),
    graphic(80),
    graphic(95),
    graphic(71),
    graphic(1, { wind: 22 }),
    graphic(0, { temp: 28 }),
  ];
  for (const kind of samples) assert.equal(kinds.has(kind), true, kind);
});

test('clear and mostly clear skies follow day and night', () => {
  assert.equal(graphic(0, { isDay: true }), 'clear-day');
  assert.equal(graphic(1, { isDay: true }), 'clear-day');
  assert.equal(graphic(0, { isDay: false }), 'clear-night');
  assert.equal(graphic(1, { isDay: false }), 'clear-night');
});

test('partly cloudy keeps a day sun or a night moon behind the cloud', () => {
  assert.equal(graphic(2, { isDay: true }), 'partly-day');
  assert.equal(graphic(2, { isDay: false }), 'partly-night');
});

test('overcast and cloudy map to the cloudy graphic', () => {
  assert.equal(graphic(3), 'cloudy');
});

test('fog and mist map to the fog graphic', () => {
  assert.equal(graphic(45), 'fog');
  assert.equal(graphic(48), 'fog');
});

test('drizzle, rain, and showers share the rain graphic', () => {
  assert.equal(graphic(51), 'rain');
  assert.equal(graphic(57), 'rain');
  assert.equal(graphic(63), 'rain');
  assert.equal(graphic(67), 'rain');
  assert.equal(graphic(80), 'rain');
  assert.equal(graphic(82), 'rain');
});

test('thunderstorms map to the storm graphic', () => {
  assert.equal(graphic(95), 'storm');
  assert.equal(graphic(99), 'storm');
});

test('snow, snow showers, and a freeze map to winter graphics', () => {
  assert.equal(graphic(71), 'snow');
  assert.equal(graphic(77), 'snow');
  assert.equal(graphic(85), 'snow');
  assert.equal(graphic(86), 'snow');
  assert.equal(graphic(0, { temp: 32 }), 'freeze');
  assert.equal(graphic(3, { temp: 28 }), 'freeze');
});

test('strong wind shows on a dry sky and yields to rain, storms, snow, and fog', () => {
  assert.equal(graphic(0, { wind: 20 }), 'wind');
  assert.equal(graphic(2, { wind: 24 }), 'wind');
  assert.equal(graphic(3, { wind: 21 }), 'wind');
  assert.equal(graphic(80, { wind: 25 }), 'rain');
  assert.equal(graphic(95, { wind: 30 }), 'storm');
  assert.equal(graphic(71, { wind: 22 }), 'snow');
  assert.equal(graphic(45, { wind: 22 }), 'fog');
});

test('rain and storms stay ahead of a freeze', () => {
  assert.equal(graphic(80, { temp: 31 }), 'rain');
  assert.equal(graphic(95, { temp: 30 }), 'storm');
  assert.equal(graphic(71, { temp: 28 }), 'snow');
});

test('an unknown forecast code still returns a supported graphic', () => {
  assert.equal(kinds.has(graphic(90)), true);
  assert.equal(graphic(90, { isDay: true }), 'partly-day');
});

test('the banner art draws every mapped graphic and stays decorative', () => {
  const art = readFileSync(new URL('../components/WeatherNowArt.astro', import.meta.url), 'utf8');
  const banner = readFileSync(new URL('../components/WeatherNowBanner.astro', import.meta.url), 'utf8');
  const weather = readFileSync(new URL('../pages/weather.astro', import.meta.url), 'utf8');
  const town = readFileSync(new URL('../pages/[town].astro', import.meta.url), 'utf8');
  for (const kind of weatherGraphicKinds) assert.match(art, new RegExp(`kind === '${kind}'`));
  assert.match(art, /aria-hidden="true"/);
  assert.match(banner, /weatherGraphic/);
  assert.match(weather, /WeatherNowBanner/);
  assert.match(town, /WeatherNowBanner/);
  assert.doesNotMatch(`${art}\n${banner}\n${weather}`, /prefers-color-scheme:\s*dark/);
  assert.doesNotMatch(`${art}\n${banner}`, /instagram/i);
});

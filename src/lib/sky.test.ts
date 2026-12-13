import assert from 'node:assert/strict';
import test from 'node:test';
import { showersWithin } from '../data/meteorShowers.ts';
import { brightStars } from '../data/brightStars.ts';
import { compass, nightFrames, phaseName, skyReport } from './sky.ts';

const evening = new Date('2026-12-13T02:00:00Z');

test('Polaris stays near the Bastrop latitude and the catalog has 25 stars', () => {
  assert.equal(brightStars.length, 25);
  const sky = skyReport(evening);
  const polaris = sky.stars.find((star) => star.name === 'Polaris');
  assert.ok(polaris);
  assert.ok(polaris.altitude > 28 && polaris.altitude < 33);
  assert.equal(polaris.up, true);
  assert.equal(sky.planets.length, 5);
  assert.ok(sky.moon.illumination >= 0 && sky.moon.illumination <= 100);
  assert.equal(sky.week.length, 7);
  assert.ok(sky.answer.includes('Bastrop'));
});

test('compass points and moon phase names stay in range', () => {
  assert.equal(compass(0), 'N');
  assert.equal(compass(90), 'E');
  assert.equal(compass(180), 'S');
  assert.equal(compass(270), 'W');
  assert.equal(phaseName(0), 'New moon');
  assert.equal(phaseName(180), 'Full moon');
});

test('tonight’s dome frames run from sunset toward sunrise', () => {
  const reel = nightFrames(evening);
  assert.ok(reel.frames.length >= 10 && reel.frames.length <= 15);
  assert.ok(reel.nowIndex >= 0 && reel.nowIndex < reel.frames.length);
  assert.match(reel.nowLabel, /Now · .+ CT/);
  const polaris = reel.frames[0].bodies.find((body) => body.id === 'Polaris');
  assert.ok(polaris);
  assert.equal(polaris.up, true);
  assert.ok(polaris.x > 0 && polaris.x < 200 && polaris.y > 0 && polaris.y < 200);
  assert.ok(reel.frames[0].at < reel.frames[reel.frames.length - 1].at);
});

test('the next 30 days from Dec 12 2026 include the Geminids and not the Perseids', () => {
  const showers = showersWithin(evening, 30).map((item) => item.shower.name);
  assert.ok(showers.includes('Geminids'));
  assert.ok(showers.includes('Ursids'));
  assert.equal(showers.includes('Perseids'), false);
});

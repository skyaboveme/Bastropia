import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  CHRISTMAS_CLOSURES_HREF,
  christmasCountdown,
  christmasOverride,
  isChristmasSeason,
  newYearCountdown,
  seasonOverride,
  seasonPhase,
} from './christmas.ts';

const atChicago = (iso: string) => new Date(iso);

test('Christmas flair stays off on the live calendar, including Dec. 21 through Dec. 26', () => {
  assert.equal(isChristmasSeason(atChicago('2026-12-21T00:00:00-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2026-12-21T10:14:00-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2026-12-24T18:00:00-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2026-12-25T12:00:00-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2026-12-26T23:59:59-06:00')), false);
  assert.equal(seasonPhase(atChicago('2026-12-21T00:00:00-06:00')), 'off');
  assert.equal(seasonPhase(atChicago('2026-12-26T23:59:59-06:00')), 'off');
});

test('Christmas flair stays off on Dec. 27 in Chicago and later', () => {
  assert.equal(isChristmasSeason(atChicago('2026-12-27T00:00:00-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2026-12-27T08:00:00-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2026-12-31T23:59:59-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2027-01-01T00:00:00-06:00')), false);
});

test('New Year flair is active from Dec. 27, 2026 through Jan. 2, 2027 in Chicago', () => {
  assert.equal(seasonPhase(atChicago('2026-12-27T00:00:00-06:00')), 'newyear');
  assert.equal(seasonPhase(atChicago('2026-12-30T18:00:00-06:00')), 'newyear');
  assert.equal(seasonPhase(atChicago('2026-12-31T23:59:59-06:00')), 'newyear');
  assert.equal(seasonPhase(atChicago('2027-01-01T00:00:00-06:00')), 'newyear');
  assert.equal(seasonPhase(atChicago('2027-01-02T23:59:59-06:00')), 'newyear');
});

test('seasonal flair turns off at Jan. 3, 2027 00:00 CT and stays off before Dec. 27', () => {
  assert.equal(seasonPhase(atChicago('2027-01-03T00:00:00-06:00')), 'off');
  assert.equal(seasonPhase(atChicago('2027-01-03T08:00:00-06:00')), 'off');
  assert.equal(seasonPhase(atChicago('2026-12-20T23:59:59-06:00')), 'off');
  assert.equal(isChristmasSeason(atChicago('2026-12-20T23:59:59-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2025-12-25T12:00:00-06:00')), false);
});

test('the UTC instant of Chicago midnight switches New Year on, then off', () => {
  // 2026-12-27 00:00:00 CT is 2026-12-27 06:00:00 UTC.
  assert.equal(seasonPhase(atChicago('2026-12-27T05:59:59.999Z')), 'off');
  assert.equal(seasonPhase(atChicago('2026-12-27T06:00:00.000Z')), 'newyear');
  assert.equal(isChristmasSeason(atChicago('2026-12-27T05:59:59.999Z')), false);
  assert.equal(isChristmasSeason(atChicago('2026-12-27T06:00:00.000Z')), false);
  // 2027-01-03 00:00:00 CT is 2027-01-03 06:00:00 UTC.
  assert.equal(seasonPhase(atChicago('2027-01-03T05:59:59.999Z')), 'newyear');
  assert.equal(seasonPhase(atChicago('2027-01-03T06:00:00.000Z')), 'off');
});

test('query override can force New Year or off, and Christmas overrides stay off', () => {
  const during = atChicago('2026-12-22T09:00:00-06:00');
  const after = atChicago('2026-12-27T09:00:00-06:00');
  assert.equal(christmasOverride('?christmas=1'), true);
  assert.equal(christmasOverride('christmas=0'), false);
  assert.equal(christmasOverride('?town=Elgin'), null);
  assert.equal(seasonOverride('?season=christmas'), 'off');
  assert.equal(seasonOverride('season=newyear'), 'newyear');
  assert.equal(seasonOverride('?season=off'), 'off');
  assert.equal(seasonOverride('?christmas=1'), 'off');
  assert.equal(seasonOverride('?christmas=0'), 'off');
  assert.equal(seasonOverride('?season=newyear&christmas=1'), 'newyear');
  assert.equal(seasonPhase(after, 'christmas'), 'off');
  assert.equal(seasonPhase(during, 'off'), 'off');
  assert.equal(seasonPhase(during, 'newyear'), 'newyear');
  assert.equal(isChristmasSeason(after, true), false);
  assert.equal(isChristmasSeason(during, false), false);
  assert.equal(isChristmasSeason(during, null), false);
});

test('the homepage countdown names the days left, then Christmas Eve and Christmas', () => {
  assert.equal(christmasCountdown(atChicago('2026-12-21T08:00:00-06:00')), '4 days until Christmas');
  assert.equal(christmasCountdown(atChicago('2026-12-23T08:00:00-06:00')), '2 days until Christmas');
  assert.equal(christmasCountdown(atChicago('2026-12-24T08:00:00-06:00')), 'Christmas Eve is here!');
  assert.equal(christmasCountdown(atChicago('2026-12-25T08:00:00-06:00')), 'Merry Christmas from Bastrop!');
  assert.equal(christmasCountdown(atChicago('2026-12-26T08:00:00-06:00')), 'Merry Christmas from Bastrop!');
});

test('the New Year countdown names the days left, New Year’s Eve, then Happy New Year 2027', () => {
  assert.equal(newYearCountdown(atChicago('2026-12-27T08:00:00-06:00')), '5 days to go');
  assert.equal(newYearCountdown(atChicago('2026-12-29T08:00:00-06:00')), '3 days to go');
  assert.equal(newYearCountdown(atChicago('2026-12-30T08:00:00-06:00')), '2 days to go');
  assert.equal(newYearCountdown(atChicago('2026-12-31T08:00:00-06:00')), "New Year's Eve");
  assert.equal(newYearCountdown(atChicago('2027-01-01T08:00:00-06:00')), 'Happy New Year 2027');
  assert.equal(newYearCountdown(atChicago('2027-01-02T08:00:00-06:00')), 'Happy New Year 2027');
});

test('the Christmas Week closures story keeps the Dec. 21 slug', () => {
  assert.equal(
    CHRISTMAS_CLOSURES_HREF,
    '/news/bastrop-county-christmas-week-2026-closures-trash-schedule-eve-services',
  );
});

test('the New Year hub is light-only, has no sparkle or snow, and Christmas chrome is gone', () => {
  const hub = readFileSync(new URL('../components/ChristmasHub.astro', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../styles/christmas.css', import.meta.url), 'utf8');
  const layout = readFileSync(new URL('../layouts/BaseLayout.astro', import.meta.url), 'utf8');
  const header = readFileSync(new URL('../components/Header.astro', import.meta.url), 'utf8');
  assert.match(hub, /Welcome 2027/);
  assert.match(hub, /data-newyear-countdown/);
  assert.match(hub, /href="\/2026"/);
  assert.match(hub, /This weekend/);
  assert.match(hub, /County events/);
  assert.doesNotMatch(hub, /christmas-hub-lights|christmas-hub-flakes|christmas-hub-tree|Christmas in Bastrop/);
  assert.doesNotMatch(css, /newyear-sparkle|christmas-snow|christmas-hub-twinkle|prefers-color-scheme:\s*dark/);
  assert.doesNotMatch(header, /newyear-sparkle|christmas-snow|christmas-holly|masthead-wordmark-lights/);
  assert.match(layout, /Happy New Year 2027/);
  assert.match(layout, /days to go/);
  assert.match(layout, /New Year's Eve/);
  assert.doesNotMatch(layout, /Merry Christmas from Bastrop!/);
  assert.doesNotMatch(layout, /bp_newyear_sparkle|bp_christmas_snow/);
});

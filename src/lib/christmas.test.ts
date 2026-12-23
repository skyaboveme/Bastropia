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

test('Christmas flair is active on Dec. 21 through Dec. 26 in Chicago', () => {
  assert.equal(isChristmasSeason(atChicago('2026-12-21T00:00:00-06:00')), true);
  assert.equal(isChristmasSeason(atChicago('2026-12-21T10:14:00-06:00')), true);
  assert.equal(isChristmasSeason(atChicago('2026-12-24T18:00:00-06:00')), true);
  assert.equal(isChristmasSeason(atChicago('2026-12-25T12:00:00-06:00')), true);
  assert.equal(isChristmasSeason(atChicago('2026-12-26T23:59:59-06:00')), true);
  assert.equal(seasonPhase(atChicago('2026-12-21T00:00:00-06:00')), 'christmas');
  assert.equal(seasonPhase(atChicago('2026-12-26T23:59:59-06:00')), 'christmas');
});

test('Christmas flair is inactive on Dec. 27 in Chicago and later', () => {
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

test('seasonal flair turns off at Jan. 3, 2027 00:00 CT and stays off before Dec. 21', () => {
  assert.equal(seasonPhase(atChicago('2027-01-03T00:00:00-06:00')), 'off');
  assert.equal(seasonPhase(atChicago('2027-01-03T08:00:00-06:00')), 'off');
  assert.equal(seasonPhase(atChicago('2026-12-20T23:59:59-06:00')), 'off');
  assert.equal(isChristmasSeason(atChicago('2026-12-20T23:59:59-06:00')), false);
  assert.equal(isChristmasSeason(atChicago('2025-12-25T12:00:00-06:00')), false);
});

test('the UTC instant of Chicago midnight switches Christmas to New Year, then off', () => {
  // 2026-12-27 00:00:00 CT is 2026-12-27 06:00:00 UTC.
  assert.equal(seasonPhase(atChicago('2026-12-27T05:59:59.999Z')), 'christmas');
  assert.equal(seasonPhase(atChicago('2026-12-27T06:00:00.000Z')), 'newyear');
  assert.equal(isChristmasSeason(atChicago('2026-12-27T05:59:59.999Z')), true);
  assert.equal(isChristmasSeason(atChicago('2026-12-27T06:00:00.000Z')), false);
  // 2027-01-03 00:00:00 CT is 2027-01-03 06:00:00 UTC.
  assert.equal(seasonPhase(atChicago('2027-01-03T05:59:59.999Z')), 'newyear');
  assert.equal(seasonPhase(atChicago('2027-01-03T06:00:00.000Z')), 'off');
});

test('query override can force Christmas, New Year, or off without changing the calendar', () => {
  const during = atChicago('2026-12-22T09:00:00-06:00');
  const after = atChicago('2026-12-27T09:00:00-06:00');
  assert.equal(christmasOverride('?christmas=1'), true);
  assert.equal(christmasOverride('christmas=0'), false);
  assert.equal(christmasOverride('?town=Elgin'), null);
  assert.equal(seasonOverride('?season=christmas'), 'christmas');
  assert.equal(seasonOverride('season=newyear'), 'newyear');
  assert.equal(seasonOverride('?season=off'), 'off');
  assert.equal(seasonOverride('?christmas=1'), 'christmas');
  assert.equal(seasonOverride('?christmas=0'), 'off');
  assert.equal(seasonOverride('?season=newyear&christmas=1'), 'newyear');
  assert.equal(seasonPhase(after, 'christmas'), 'christmas');
  assert.equal(seasonPhase(during, 'off'), 'off');
  assert.equal(seasonPhase(during, 'newyear'), 'newyear');
  assert.equal(isChristmasSeason(after, true), true);
  assert.equal(isChristmasSeason(during, false), false);
  assert.equal(isChristmasSeason(during, null), true);
});

test('the homepage countdown names the days left, then Christmas Eve and Christmas', () => {
  assert.equal(christmasCountdown(atChicago('2026-12-21T08:00:00-06:00')), '4 days until Christmas');
  assert.equal(christmasCountdown(atChicago('2026-12-23T08:00:00-06:00')), '2 days until Christmas');
  assert.equal(christmasCountdown(atChicago('2026-12-24T08:00:00-06:00')), 'Christmas Eve is here!');
  assert.equal(christmasCountdown(atChicago('2026-12-25T08:00:00-06:00')), 'Merry Christmas from Bastrop!');
  assert.equal(christmasCountdown(atChicago('2026-12-26T08:00:00-06:00')), 'Merry Christmas from Bastrop!');
});

test('the New Year countdown names the days left, New Year’s Eve, then Happy New Year', () => {
  assert.equal(newYearCountdown(atChicago('2026-12-27T08:00:00-06:00')), '5 days until 2027');
  assert.equal(newYearCountdown(atChicago('2026-12-30T08:00:00-06:00')), '2 days until 2027');
  assert.equal(newYearCountdown(atChicago('2026-12-31T08:00:00-06:00')), "New Year's Eve in Bastrop County");
  assert.equal(newYearCountdown(atChicago('2027-01-01T08:00:00-06:00')), 'Happy New Year, 2027!');
  assert.equal(newYearCountdown(atChicago('2027-01-02T08:00:00-06:00')), 'Happy New Year, 2027!');
});

test('the Christmas Week closures story keeps the Dec. 21 slug', () => {
  assert.equal(
    CHRISTMAS_CLOSURES_HREF,
    '/news/bastrop-county-christmas-week-2026-closures-trash-schedule-eve-services',
  );
});

test('the Holiday Hub card stays festive, light-only, and still on reduced motion', () => {
  const hub = readFileSync(new URL('../components/ChristmasHub.astro', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../styles/christmas.css', import.meta.url), 'utf8');
  const layout = readFileSync(new URL('../layouts/BaseLayout.astro', import.meta.url), 'utf8');
  assert.match(hub, /christmas-hub-lights/);
  assert.match(hub, /christmas-hub-flakes/);
  assert.match(hub, /christmas-hub-tree/);
  assert.match(css, /christmas-hub-twinkle/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.doesNotMatch(`${hub}\n${css}`, /prefers-color-scheme:\s*dark/);
  assert.match(layout, /Christmas Eve is here!/);
  assert.match(layout, /Merry Christmas from Bastrop!/);
});

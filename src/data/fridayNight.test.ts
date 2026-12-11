import assert from 'node:assert/strict';
import test from 'node:test';
import {
  eventWhen,
  eventWindow,
  formatClock,
  fridayNightEvents,
  fridayNightRoad,
  isAfterGuide,
  isHappening,
  sortedFridayNightEvents,
  visibleFridayNightEvents,
} from './fridayNight.ts';

const byId = (id: string) => fridayNightEvents.find((event) => event.id === id)!;

test('Friday night events stay in start-then-title order and keep the published window', () => {
  assert.equal(fridayNightEvents.length, 15);
  assert.equal(fridayNightRoad.games.length, 6);
  const titles = sortedFridayNightEvents().map((event) => event.title);
  assert.deepEqual(titles.slice(0, 2), [
    'Elgin girls soccer vs. Giddings (scrimmage)',
    'River of Lights',
  ]);
  assert.deepEqual(titles.slice(2, 8), [
    'Holiday Music in the Park',
    "It's a Wonderful Life movie night",
    'Meet Santa and Mrs. Claus',
    'Rendezvous Gala',
    'Sherwood Celtic Yuletide Festival',
    'Twisted Christmas at Scream Hollow',
  ]);
  assert.equal(eventWindow(byId('lifewomen-bingo')), 'early');
  assert.equal(eventWindow(byId('jamie-krueger')), 'late');
  assert.equal(formatClock(byId('elgin-girls-soccer').start), '5:30 p.m.');
  assert.equal(eventWhen(byId('river-of-lights')), 'Dusk (sunset about 5:30 p.m.)–about 10 p.m.');
  assert.equal(eventWhen(byId('holiday-music-park')), '6 p.m.–7 p.m.');
  assert.equal(visibleFridayNightEvents('McDade', 'early').map((event) => event.id).join(), 'celtic-yuletide');
  assert.equal(visibleFridayNightEvents('All', 'late').length, 6);
  assert.equal(visibleFridayNightEvents('Elgin', 'late').length, 0);
});

test('Happening now is only during the Dec. 11 evening in Central Time', () => {
  const during = new Date('2026-12-11T18:15:00-06:00');
  assert.equal(isHappening(byId('holiday-music-park'), during), true);
  assert.equal(isHappening(byId('river-of-lights'), during), true);
  assert.equal(isHappening(byId('lifewomen-bingo'), during), false);
  assert.equal(isHappening(byId('jamie-krueger'), during), false);
  const late = new Date('2026-12-11T23:50:00-06:00');
  assert.equal(isAfterGuide(late), false);
  assert.equal(isHappening(byId('river-of-lights'), late), false);
  assert.equal(isHappening(byId('legion-karaoke'), late), true);
  const nextDay = new Date('2026-12-12T00:05:00-06:00');
  assert.equal(isAfterGuide(nextDay), true);
  assert.equal(isHappening(byId('scream-hollow'), nextDay), false);
});

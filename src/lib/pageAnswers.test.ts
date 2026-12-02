import assert from 'node:assert/strict';
import test from 'node:test';
import { isWorshipListing, selectWeekendFeatures } from './events.ts';
import { schoolSummary, type SchoolDay } from './interruptions.ts';
import { roadCopy, weatherCopy, weekendAnswer } from './pageAnswers.ts';

function day(status: SchoolDay['status'], fromMemory = false): SchoolDay {
  return {
    name: 'Bastrop ISD',
    short: 'Bastrop',
    href: 'https://www.bisdtx.org/',
    status,
    label: status === 'normal' ? 'Normal day' : 'Not posted',
    note: 'note',
    checkedAt: fromMemory ? '2026-12-01T18:00:00.000Z' : '2026-12-02T18:00:00.000Z',
    fromMemory,
  };
}

test('a failed school check with no saved reading is not a normal day', () => {
  const summary = schoolSummary([day('unknown'), day('normal'), day('normal'), day('normal')]);
  assert.equal(summary.label, 'Check districts');
  assert.notEqual(summary.label, 'Normal day');
});

test('a saved school reading is labeled as a last reading', () => {
  const summary = schoolSummary([day('normal', true), day('normal', true), day('normal', true), day('normal', true)]);
  assert.equal(summary.label, 'Check districts');
  assert.equal(summary.detail, 'Last reading');
});

test('a live normal day still says normal', () => {
  const summary = schoolSummary([day('normal'), day('normal'), day('normal'), day('normal')]);
  assert.equal(summary.label, 'Normal day');
});

test('a missed DriveTexas read does not invent a clear road report', () => {
  const copy = roadCopy({ roads: [], closures: [], loaded: false }, new Date('2026-12-02T18:00:00Z'));
  assert.match(copy.answer, /did not load/);
  assert.doesNotMatch(copy.answer, /no road closures/);
});

test('a missed forecast does not invent a temperature', () => {
  const copy = weatherCopy(null, [], new Date('2026-12-02T18:00:00Z'));
  assert.match(copy.answer, /did not load/);
  assert.doesNotMatch(copy.answer, /\d+°/);
});

function listing(title: string, start: string, schedule = 'timed') {
  return { title, start: new Date(start), schedule };
}

test('weekend features prefer the named Dec 4–6 listings over earlier rows', () => {
  const rows = [
    listing('Hypothermia: Safety Training and More', '2026-12-04T09:00:00-06:00'),
    listing("Elgin ISD Elementary Schools' Downtown Winter Concert", '2026-12-04T18:00:00-06:00'),
    listing('Musical: Annie', '2026-12-04T19:30:00-06:00'),
    listing('Christmas on the Katy Line', '2026-12-05T00:00:00-06:00', 'all-day'),
    listing('Christmas on the Katy Line & Lighted Parade 2026', '2026-12-05T10:00:00-06:00'),
    listing('Holiday by the Tracks Lighted Christmas Parade', '2026-12-05T18:00:00-06:00'),
    listing('Art After Dark- Holiday Bash!', '2026-12-05T00:00:00-06:00', 'all-day'),
    listing('Musical: Annie', '2026-12-06T14:30:00-06:00'),
  ];
  const picks = selectWeekendFeatures(rows);
  assert.deepEqual(picks.map((row) => row.title), [
    "Elgin ISD Elementary Schools' Downtown Winter Concert",
    'Musical: Annie',
    'Christmas on the Katy Line & Lighted Parade 2026',
  ]);
  assert.equal(picks[1].start.toISOString(), rows[2].start.toISOString());
});

test('a weekend with none of the named listings does not invent biggest events', () => {
  const answer = weekendAnswer({
    keys: ['2026-12-04', '2026-12-06'],
    picks: [],
    count: 4,
    weather: null,
    now: new Date('2026-12-02T18:00:00Z'),
  });
  assert.match(answer, /featured listings are not on this calendar/);
  assert.doesNotMatch(answer, /biggest events/);
});

test('worship filter leaves holiday events and removes church services', () => {
  const worship = (title: string) => isWorshipListing({ data: { title } } as never);
  assert.equal(worship('Calvary Baptist Church Sunday Worship'), true);
  assert.equal(worship('Elgin Seventh-day Adventist Church Saturday Worship'), true);
  assert.equal(worship('Holiday by the Tracks Lighted Christmas Parade'), false);
  assert.equal(worship('Musical: Annie'), false);
  assert.equal(worship('Art After Dark- Holiday Bash!'), false);
});

test('weekend answer omits weather when the forecast is missing', () => {
  const answer = weekendAnswer({
    keys: ['2026-12-04', '2026-12-05', '2026-12-06'],
    picks: [{ title: 'Parade', city: 'Smithville', when: 'Saturday, December 6, 6:30 PM' }],
    count: 1,
    weather: null,
    now: new Date('2026-12-02T18:00:00Z'),
  });
  assert.doesNotMatch(answer, /Weather:/);
  assert.match(answer, /Parade, Smithville/);
});

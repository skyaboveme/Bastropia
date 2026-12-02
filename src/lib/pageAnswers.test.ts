import assert from 'node:assert/strict';
import test from 'node:test';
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

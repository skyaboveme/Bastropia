import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eventRows, headlineList, lotteryRows, movieRows, weatherSlate } from './tvBumpers.ts';

test('weather slate tolerates missing data and half days', () => {
  assert.equal(weatherSlate(null, () => 'x', null), null);
  const slate = weatherSlate(
    { town: 'Bastrop', temp: 61.6, code: 2, daily: [{ high: 70, low: 40, hasHigh: false, rain: 20.2 }] },
    () => 'Partly cloudy',
    [{ event: 'Wind Advisory' }],
  )!;
  assert.deepEqual([slate.temp, slate.high, slate.low, slate.rainChance, slate.alert], [62, null, 40, 20, 'Wind Advisory']);
});

test('event rows use Central Time and skip times for all-day listings', () => {
  const rows = eventRows([
    { data: { title: 'Parade', start: new Date('2026-12-20T01:00:00Z'), schedule: 'timed', city: 'Bastrop', venue: 'Main St.' } },
    { data: { title: 'Market', start: new Date('2026-12-21T18:00:00Z'), schedule: 'all-day', city: 'Elgin', venue: '' } },
  ]);
  assert.deepEqual(rows[0], { title: 'Parade', when: 'Sat, Dec 19, 7 p.m.', where: 'Main St.' });
  assert.deepEqual(rows[1], { title: 'Market', when: 'Mon, Dec 21', where: 'Elgin' });
});

test('empty movie and lottery sources give empty rows', () => {
  assert.deepEqual(movieRows(null, new Date()), []);
  assert.deepEqual(lotteryRows(null, new Date()), []);
});

test('headlines are newest first, not future-dated, and bounded', () => {
  const now = new Date('2026-12-19T12:00:00Z');
  const story = (id: string, d: string) => ({ id, data: { title: id, pubDate: new Date(d) } });
  const out = headlineList([story('a', '2026-12-17T00:00:00Z'), story('future', '2027-01-01T00:00:00Z'), story('b', '2026-12-18T00:00:00Z')], now, 5);
  assert.deepEqual(out.map((h) => h.href), ['/news/b', '/news/a']);
});

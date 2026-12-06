import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chicagoDate,
  isBotUserAgent,
  listingEventOk,
  listingSlugOk,
  metricWindows,
  metricsSince,
  sameOrigin,
  sumCounts,
  weekBars,
  weekStartMonday,
} from './listingMetrics.ts';

test('bots are skipped and listing events stay on a short list', () => {
  assert.equal(isBotUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1)'), true);
  assert.equal(isBotUserAgent(''), true);
  assert.equal(isBotUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), false);
  assert.equal(listingEventOk('directions-tap'), true);
  assert.equal(listingEventOk('banner'), false);
  assert.equal(listingSlugOk('sample-bakery'), true);
  assert.equal(listingSlugOk('../etc'), false);
});

test('weeks are Monday-start in the Chicago calendar', () => {
  assert.equal(chicagoDate(new Date('2026-12-06T18:00:00.000Z')), '2026-12-06');
  assert.equal(weekStartMonday('2026-12-06'), '2026-11-30');
  const windows = metricWindows('2026-12-06');
  assert.equal(windows.thisStart, '2026-11-30');
  assert.equal(windows.lastStart, '2026-11-23');
  assert.equal(windows.lastEnd, '2026-11-29');
  assert.equal(windows.monthStart, '2026-12-01');
  const rows = [
    { day: '2026-12-05', event: 'view', count: 4 },
    { day: '2026-11-28', event: 'view', count: 2 },
    { day: '2026-12-02', event: 'phone-tap', count: 1 },
  ];
  assert.equal(sumCounts(rows, 'view', windows.thisStart, windows.today), 4);
  assert.equal(sumCounts(rows, 'view', windows.lastStart, windows.lastEnd), 2);
  assert.equal(sumCounts(rows, 'phone-tap', windows.monthStart, windows.today), 1);
  const bars = weekBars(rows, '2026-12-06');
  assert.equal(bars.length, 8);
  assert.equal(bars[7].views, 4);
  assert.equal(bars[0].start < metricsSince, true);
});

test('event posts from another site are ignored', () => {
  assert.equal(sameOrigin('https://bastropia.com', 'bastropia.com'), true);
  assert.equal(sameOrigin(null, 'bastropia.com'), true);
  assert.equal(sameOrigin('https://evil.example', 'bastropia.com'), false);
});

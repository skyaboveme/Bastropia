import assert from 'node:assert/strict';
import test from 'node:test';
import { RAIN_CRON, formatInches, rainCardLabel, rainInches, rainReportFromSites } from './rainReport.ts';

const row = (id: string, week: unknown, extra: Record<string, unknown> = {}) => ({
  siteNumber: id,
  rainfall1Day: 0.1,
  rainfall1Week: week,
  rainfall30Days: 2.2,
  rainfallMonth: 0.4,
  rainfallYear: 24.5,
  dateTime: '2026-12-07T17:55:22Z',
  ...extra,
});

test('known gauges keep 24-hour, 7-day, 30-day, month, and year totals', () => {
  const report = rainReportFromSites(
    [
      row('5499', 0.2),
      row('5541', 0.4),
      row('5590', 1.5),
      row('9999', 9),
      row('5489', 'NULL', { rainfall1Day: 'NULL', rainfallYear: null }),
    ],
    '2026-12-07T18:00:00.000Z',
  );
  const bastrop = report.gauges.find((gauge) => gauge.id === '5499');
  const smithville = report.gauges.find((gauge) => gauge.id === '5541');
  const giddings = report.gauges.find((gauge) => gauge.id === '5590');
  const piney = report.gauges.find((gauge) => gauge.id === '5489');
  assert.equal(report.gauges.some((gauge) => gauge.id === '9999'), false);
  assert.equal(bastrop?.town, 'Bastrop');
  assert.equal(bastrop?.hours24, 0.1);
  assert.equal(bastrop?.days7, 0.2);
  assert.equal(bastrop?.days30, 2.2);
  assert.equal(smithville?.month, 0.4);
  assert.equal(smithville?.year, 24.5);
  assert.equal(giddings?.inCounty, false);
  assert.equal(piney?.days7, null);
  assert.equal(piney?.year, null);
  assert.equal(rainInches('NULL'), null);
  assert.equal(formatInches(null), '—');
  assert.equal(rainCardLabel(0), '0 in');
});

test('the homepage figure averages in-county gauges and skips the ones next door', () => {
  const report = rainReportFromSites([row('5499', 1), row('5541', 3), row('5590', 10), row('5489', null)], '2026-12-07T18:00:00.000Z');
  assert.equal(report.countyWeek, 2);
  assert.equal(RAIN_CRON, '17 * * * *');
});

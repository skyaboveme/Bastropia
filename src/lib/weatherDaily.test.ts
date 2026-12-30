import assert from 'node:assert/strict';
import test from 'node:test';
import { applyGridDayTemps, dailyFromNwsPeriods, type DailyForecast } from './weather.ts';

const tonightOnly = [
  {
    startTime: '2026-12-29T18:00:00-06:00',
    isDaytime: false,
    temperature: 33,
    shortForecast: 'Mostly Cloudy',
    probabilityOfPrecipitation: { value: 2 },
  },
  {
    startTime: '2026-12-30T06:00:00-06:00',
    isDaytime: true,
    temperature: 64,
    shortForecast: 'Sunny',
    probabilityOfPrecipitation: { value: 0 },
  },
];

test('an evening NWS period list has tonight\'s low and no daytime high yet', () => {
  const daily = dailyFromNwsPeriods(tonightOnly, new Map());
  const today = daily.find((day) => day.date === '2026-12-29');
  assert.ok(today);
  assert.equal(today.hasHigh, false);
  assert.equal(today.hasLow, true);
  assert.equal(today.low, 33);
});

test('grid max and min fill a missing daytime high after NWS drops This Afternoon', () => {
  const daily = dailyFromNwsPeriods(tonightOnly, new Map());
  const filled = applyGridDayTemps(
    daily,
    {
      uom: 'wmoUnit:degC',
      values: [{ validTime: '2026-12-29T16:00:00+00:00/PT10H', value: 14.444444444444445 }],
    },
    {
      uom: 'wmoUnit:degC',
      values: [{ validTime: '2026-12-30T01:00:00+00:00/PT14H', value: 0.5555555555555556 }],
    },
  );
  const today = filled.find((day) => day.date === '2026-12-29');
  assert.ok(today);
  assert.equal(today.hasHigh, true);
  assert.equal(today.high, 58);
  assert.equal(today.hasLow, true);
  assert.equal(today.low, 33);
});

test('grid temps leave a day alone when the period list already has a high and low', () => {
  const day: DailyForecast = {
    date: '2026-12-29',
    high: 59,
    low: 33,
    hasHigh: true,
    hasLow: true,
    code: 3,
    rain: 2,
    inches: 0,
  };
  const [filled] = applyGridDayTemps(
    [day],
    { uom: 'wmoUnit:degC', values: [{ validTime: '2026-12-29T16:00:00+00:00/PT10H', value: 20 }] },
    { uom: 'wmoUnit:degC', values: [{ validTime: '2026-12-30T01:00:00+00:00/PT14H', value: 5 }] },
  );
  assert.equal(filled.high, 59);
  assert.equal(filled.low, 33);
});

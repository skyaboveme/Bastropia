import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allergenLabel,
  googlePollenLevel,
  isPollenReport,
  pollenAnswer,
  pollenCard,
  pollenComLevel,
  pollenFaqs,
  reportFromGoogle,
  reportFromPollenCom,
} from './pollen.ts';
import { fetchPollenReport } from './pollenStore.ts';

const current = {
  Type: 'pollen',
  ForecastDate: '2026-12-28T00:00:00-05:00',
  Location: {
    ZIP: '78602',
    City: 'BASTROP',
    State: 'TX',
    DisplayLocation: 'Bastrop, TX',
    periods: [
      { Type: 'Yesterday', Index: 10.6, Triggers: [{ Name: 'Juniper', PlantType: 'Tree' }] },
      { Type: 'Today', Index: 9.9, Triggers: [{ Name: 'Juniper', PlantType: 'Tree' }] },
      { Type: 'Tomorrow', Index: 9.2, Triggers: [{ Name: 'Juniper', PlantType: 'Tree' }] },
    ],
  },
};

const extended = {
  Type: 'pollen',
  ForecastDate: '2026-12-28T00:00:00-05:00',
  Location: {
    ZIP: '78602',
    DisplayLocation: 'Bastrop, TX',
    periods: [
      { Period: '2026-12-28T16:37:07.5', Index: 9.9 },
      { Period: '2026-12-29T16:37:07.5', Index: 9.2 },
      { Period: '2026-12-30T16:37:07.5', Index: 8.5 },
      { Period: '2026-12-31T16:37:07.5', Index: 9.8 },
      { Period: '2027-01-01T16:37:07.5', Index: 10.7 },
    ],
  },
};

test('pollen.com index bands map onto the four site levels', () => {
  assert.equal(pollenComLevel(0), 'Low');
  assert.equal(pollenComLevel(2.4), 'Low');
  assert.equal(pollenComLevel(2.5), 'Moderate');
  assert.equal(pollenComLevel(7.2), 'Moderate');
  assert.equal(pollenComLevel(7.3), 'High');
  assert.equal(pollenComLevel(9.6), 'High');
  assert.equal(pollenComLevel(9.7), 'Very High');
  assert.equal(pollenComLevel(9.9), 'Very High');
});

test('Google UPI bands map onto the four site levels', () => {
  assert.equal(googlePollenLevel(0), 'Low');
  assert.equal(googlePollenLevel(2), 'Low');
  assert.equal(googlePollenLevel(3), 'Moderate');
  assert.equal(googlePollenLevel(4), 'High');
  assert.equal(googlePollenLevel(5), 'Very High');
});

test('juniper is labeled mountain cedar', () => {
  assert.equal(allergenLabel('Juniper'), 'Mountain cedar');
  assert.equal(allergenLabel('Oak'), 'Oak');
});

test('a live-shaped pollen.com pair becomes a five-day report', () => {
  const report = reportFromPollenCom(current, extended, '2026-12-28T22:36:31.000Z');
  assert.ok(report);
  assert.equal(isPollenReport(report), true);
  assert.equal(report?.today.index, 9.9);
  assert.equal(report?.today.level, 'Very High');
  assert.equal(report?.today.triggers[0]?.label, 'Mountain cedar');
  assert.equal(report?.outlook.length, 5);
  assert.equal(report?.outlook[0]?.triggers[0]?.label, 'Mountain cedar');
  assert.equal(report?.outlook[4]?.index, 10.7);
  const card = pollenCard(report);
  assert.equal(card?.href, '/pollen');
  assert.equal(card?.value, 'Very High');
  assert.equal(card?.detail, 'Mountain cedar');
  assert.equal(card?.alert, true);
});

test('a short or empty pollen.com payload is not turned into a made-up count', () => {
  assert.equal(reportFromPollenCom(current, { Location: { periods: [] } }, '2026-12-28T22:36:31.000Z'), null);
  assert.equal(reportFromPollenCom({}, extended, '2026-12-28T22:36:31.000Z'), null);
  assert.equal(pollenCard(null), null);
});

test('Google dailyInfo becomes a report and prefers the top plant', () => {
  const report = reportFromGoogle(
    {
      dailyInfo: [
        {
          date: { year: 2026, month: 12, day: 28 },
          pollenTypeInfo: [{ code: 'TREE', displayName: 'Tree', indexInfo: { value: 4 } }],
          plantInfo: [
            { code: 'JUNIPER', displayName: 'Juniper', indexInfo: { value: 5 } },
            { code: 'OAK', displayName: 'Oak', indexInfo: { value: 2 } },
          ],
        },
        {
          date: { year: 2026, month: 12, day: 29 },
          pollenTypeInfo: [{ code: 'TREE', displayName: 'Tree', indexInfo: { value: 3 } }],
        },
      ],
    },
    '2026-12-28T22:36:31.000Z',
  );
  assert.equal(report?.source, 'google');
  assert.equal(report?.today.level, 'Very High');
  assert.equal(report?.today.triggers[0]?.label, 'Mountain cedar');
  assert.equal(report?.outlook.length, 2);
});

test('the AEO answer states the count and does not invent one when the source fails', () => {
  const report = reportFromPollenCom(current, extended, '2026-12-28T22:36:31.000Z');
  const answer = pollenAnswer(report, 'Monday, Dec. 28, 4:36 PM CT');
  assert.match(answer, /very high/);
  assert.match(answer, /mountain cedar/);
  assert.match(answer, /9\.9/);
  const missing = pollenAnswer(null, 'Monday, Dec. 28, 4:36 PM CT');
  assert.match(missing, /unavailable/);
  assert.doesNotMatch(missing, /9\.9/);
  assert.equal(pollenFaqs(report, 'stamp')[0]?.q, 'What is the pollen count in Bastrop County today?');
});

test('the provider uses Google when a key is set and falls back to pollen.com', async () => {
  const calls: string[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    if (url.includes('pollen.googleapis.com')) {
      return new Response('nope', { status: 403 });
    }
    if (url.includes('/forecast/current/')) return Response.json(current);
    if (url.includes('/forecast/extended/')) return Response.json(extended);
    return new Response('missing', { status: 404 });
  };
  const report = await fetchPollenReport(fetchImpl, new Date('2026-12-28T22:36:31.000Z'), 'test-key');
  assert.equal(report?.source, 'pollen.com');
  assert.equal(report?.today.index, 9.9);
  assert.equal(calls.some((url) => url.includes('pollen.googleapis.com')), true);
  assert.equal(calls.some((url) => url.includes('pollen.com')), true);
});

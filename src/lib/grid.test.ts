import assert from 'node:assert/strict';
import test from 'node:test';
import { conditionFromErcot, gridCard, lastActualSupply, reportFromErcot } from './grid.ts';
import { fetchGridReport } from './gridStore.ts';

const prc = {
  lastUpdated: '2026-12-29 13:22:52-0600',
  current_condition: {
    condition_note: 'There is enough power for current demand.',
    eea_level: 0,
    state: 'normal',
    title: 'Normal Conditions',
    prc_value: '18,660',
  },
};

const supply = {
  lastUpdated: '2026-12-29 13:20:00-0600',
  data: [
    { demand: 53201, capacity: 88598, forecast: 0, timestamp: '2026-12-29 13:20:00-0600' },
    { demand: 53211, capacity: 88961, forecast: 1, timestamp: '2026-12-29 13:25:00-0600' },
  ],
};

test('ERCOT normal conditions parse reserves and the last actual interval', () => {
  const report = reportFromErcot(prc, supply, '2026-12-29T19:22:00.000Z');
  assert.ok(report);
  assert.equal(report.condition.label, 'Normal');
  assert.equal(report.reservesMw, 18660);
  assert.equal(report.demandMw, 53201);
  assert.equal(report.capacityMw, 88598);
  assert.equal(gridCard(report).value, 'Normal');
});

test('EEA and conservation titles map to alert and watch tones', () => {
  assert.equal(conditionFromErcot({ title: 'EEA Level 2', eea_level: 2, state: 'eea' })?.tone, 'alert');
  assert.equal(conditionFromErcot({ title: 'Conservation Appeal', eea_level: 0, state: 'conservation' })?.label, 'Conservation');
});

test('forecast rows are not treated as current demand', () => {
  const last = lastActualSupply(supply);
  assert.equal(last.demandMw, 53201);
});

test('a failed ERCOT fetch returns null instead of invented numbers', async () => {
  const report = await fetchGridReport(async () => new Response('nope', { status: 503 }));
  assert.equal(report, null);
  assert.equal(gridCard(null).detail, 'Check status');
});

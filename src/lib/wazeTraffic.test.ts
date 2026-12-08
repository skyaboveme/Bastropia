import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WAZERUN_CRON,
  WAZERUN_MAX,
  WAZERUN_MEMORY_MB,
  fetchWazeSnapshot,
  normalizeWazeItems,
  refreshWazeResult,
  wazeIncidentLine,
  wazeInput,
  wazeRunUrl,
  wazeWindowOpen,
} from './wazeTraffic.ts';

const now = new Date('2026-12-07T18:12:00Z');

test('the county query stays inside the actor caps and the cheap memory setting', () => {
  assert.equal(wazeInput.operation, 'alertsAndJams');
  assert.equal(wazeInput.bottomLeft, '29.95,-97.65');
  assert.equal(wazeInput.topRight, '30.35,-96.95');
  assert.equal(wazeInput.maxAlerts, 100);
  assert.ok(wazeInput.maxAlerts <= WAZERUN_MAX);
  assert.ok(wazeInput.maxJams <= WAZERUN_MAX);
  assert.equal(WAZERUN_MEMORY_MB, 128);
  const url = new URL(wazeRunUrl());
  assert.equal(url.pathname, '/v2/acts/sian.agency~waze-traffic-scraper/run-sync-get-dataset-items');
  assert.equal(url.searchParams.get('memory'), '128');
  assert.equal(url.searchParams.get('timeout'), '90');
  assert.equal(WAZERUN_CRON, '0 0,10-23 * * *');
});

test('Chicago hours 5 through 18 are the only paid hours, in CST and CDT', () => {
  assert.equal(wazeWindowOpen(new Date('2026-12-07T11:00:00Z')), true);
  assert.equal(wazeWindowOpen(new Date('2026-12-07T10:00:00Z')), false);
  assert.equal(wazeWindowOpen(new Date('2026-12-07T00:00:00Z')), true);
  assert.equal(wazeWindowOpen(new Date('2026-07-07T10:00:00Z')), true);
  assert.equal(wazeWindowOpen(new Date('2026-07-07T23:00:00Z')), true);
  assert.equal(wazeWindowOpen(new Date('2026-07-07T00:00:00Z')), false);
});

test('alerts and jams keep the fields the map needs', () => {
  const normalized = normalizeWazeItems([
    {
      recordType: 'alert',
      alertType: 'ACCIDENT',
      alertSubtype: 'ACCIDENT_MAJOR',
      street: 'SH 71 EB near FM 969',
      latitude: 30.11,
      longitude: -97.32,
      alertReliability: 8,
      publishDatetimeUtc: '2026-12-07T18:00:00.000Z',
    },
    {
      recordType: 'jam',
      street: 'US 290',
      speedKmh: 16,
      delaySeconds: 480,
      jamLevel: 4,
      lineCoordinates: [
        { x: -97.4, y: 30.1 },
        [-97.35, 30.12],
      ],
    },
    { recordType: 'venue', street: 'Ignore me' },
    { recordType: 'alert', alertType: 'HAZARD', street: 'No pin' },
    {
      recordType: 'alert',
      alertType: 'ACCIDENT',
      street: 'Pflugerville',
      latitude: 30.45,
      longitude: -97.62,
      publishDatetimeUtc: '2026-12-07T18:05:00.000Z',
    },
    {
      recordType: 'jam',
      street: 'I-35',
      jamLevel: 3,
      lineCoordinates: [
        [30.45, -97.62],
        [30.5, -97.6],
      ],
    },
  ]);
  assert.equal(normalized.alerts.length, 1);
  assert.equal(normalized.alerts[0].type, 'ACCIDENT');
  assert.equal(normalized.alerts[0].subtype, 'ACCIDENT_MAJOR');
  assert.equal(normalized.alerts[0].street, 'SH 71 EB near FM 969');
  assert.equal(normalized.alerts[0].lat, 30.11);
  assert.equal(normalized.alerts[0].reliability, 8);
  assert.equal(normalized.jams.length, 1);
  assert.equal(normalized.jams[0].speedKmh, 16);
  assert.equal(normalized.jams[0].delaySeconds, 480);
  assert.equal(normalized.jams[0].level, 4);
  assert.deepEqual(normalized.jams[0].line, [
    [30.1, -97.4],
    [30.12, -97.35],
  ]);
  assert.equal(wazeIncidentLine(normalized.alerts[0], now), 'Crash · SH 71 EB near FM 969 · 12 min ago');
});

test('a failed run keeps the last good snapshot and does not call Apify outside hours', async () => {
  const previous = {
    fetchedAt: '2026-12-07T17:00:00.000Z',
    alerts: [],
    jams: [],
  };
  let calls = 0;
  const fetchImpl: typeof fetch = async () => {
    calls += 1;
    return new Response('nope', { status: 500 });
  };
  const failed = await refreshWazeResult({ token: 'token', now, previous, fetchImpl });
  assert.equal(failed.ran, false);
  assert.equal(failed.reason, 'fetch');
  assert.equal(failed.snapshot, previous);
  assert.equal(calls, 1);

  const closed = await refreshWazeResult({
    token: 'token',
    now: new Date('2026-12-07T10:00:00Z'),
    previous,
    fetchImpl,
  });
  assert.equal(closed.reason, 'closed');
  assert.equal(calls, 1);

  const missing = await refreshWazeResult({ token: '', now, previous, fetchImpl, force: true });
  assert.equal(missing.reason, 'token');
  assert.equal(calls, 1);
});

test('a successful run replaces the snapshot from the dataset items', async () => {
  const fetchImpl: typeof fetch = async (_url, init) => {
    assert.equal(init?.method, 'POST');
    assert.equal((init?.headers as Record<string, string>).authorization, 'Bearer token');
    const body = JSON.parse(String(init?.body));
    assert.equal(body.maxAlerts, 100);
    return new Response(
      JSON.stringify([
        {
          recordType: 'alert',
          alertType: 'POLICE',
          street: 'SH 95',
          latitude: 30.2,
          longitude: -97.3,
          publishDatetimeUtc: '2026-12-07T18:10:00.000Z',
        },
      ]),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };
  const result = await fetchWazeSnapshot('token', fetchImpl, now);
  assert.equal(result?.alerts[0].type, 'POLICE');
  assert.equal(result?.fetchedAt, now.toISOString());
});

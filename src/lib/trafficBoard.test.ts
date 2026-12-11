import assert from 'node:assert/strict';
import test from 'node:test';
import type { TrafficAlert } from './traffic.ts';
import {
  inTrafficCounty,
  jamInCounty,
  latestTrafficReports,
  recentTrafficReports,
  trafficNowSlide,
  trafficSampleSnapshot,
  townNear,
  trafficCountLine,
  trafficCounts,
  trafficUpdatedLabel,
  wazePlainLabel,
} from './trafficBoard.ts';
import type { WazeAlert } from './wazeTraffic.ts';

const now = new Date('2026-12-07T19:16:00Z');

function alert(partial: Partial<WazeAlert> & Pick<WazeAlert, 'reportedAt'>): WazeAlert {
  return {
    type: 'HAZARD',
    subtype: '',
    street: 'SH 71',
    lat: 30.11,
    lon: -97.32,
    reliability: null,
    ...partial,
  };
}

test('a Waze subtype is plain English', () => {
  assert.equal(wazePlainLabel('HAZARD', 'HAZARD_ON_SHOULDER_CAR_STOPPED'), 'Car stopped on shoulder');
  assert.equal(wazePlainLabel('ACCIDENT', 'ACCIDENT_MAJOR'), 'Major crash');
  assert.equal(wazePlainLabel('POLICE', ''), 'Police');
  assert.equal(wazePlainLabel('HAZARD_ON_SHOULDER_CAR_STOPPED', '').includes('HAZARD_'), false);
});

test('pins north of the county, including Pflugerville, stay off the map', () => {
  assert.equal(inTrafficCounty(30.1, -97.31), true);
  assert.equal(inTrafficCounty(30.45, -97.62), false);
  assert.equal(inTrafficCounty(29.9, -97.31), false);
  assert.equal(
    jamInCounty({
      street: 'US 290',
      speedKmh: null,
      delaySeconds: null,
      level: 2,
      line: [
        [30.1, -97.4],
        [30.12, -97.35],
      ],
    }),
    true,
  );
  assert.equal(
    jamInCounty({
      street: 'US 290',
      speedKmh: null,
      delaySeconds: null,
      level: 2,
      line: [
        [30.1, -97.4],
        [30.45, -97.62],
      ],
    }),
    false,
  );
  assert.equal(
    jamInCounty({
      street: 'I-35',
      speedKmh: null,
      delaySeconds: null,
      level: 3,
      line: [
        [30.45, -97.62],
        [30.5, -97.6],
      ],
    }),
    false,
  );
});

test('the sample snapshot stays inside Bastrop County', () => {
  const sample = trafficSampleSnapshot(now);
  assert.equal(sample.alerts.every((alert) => inTrafficCounty(alert.lat, alert.lon)), true);
  assert.equal(sample.jams.every(jamInCounty), true);
  assert.equal(sample.alerts.length >= 3, true);
});

test('a pin near Bastrop is named and a far pin is not', () => {
  assert.equal(townNear(30.11, -97.32), 'Bastrop');
  assert.equal(townNear(30.35, -97.37), 'Elgin');
  assert.equal(townNear(31.5, -97.3), '');
});

test('the header clock uses the Waze fetch time in Central', () => {
  assert.equal(trafficUpdatedLabel('2026-12-07T19:16:00Z'), 'Updated 1:16 PM CT');
  assert.equal(trafficUpdatedLabel(''), '');
});

test('counts name crashes, police, and slowdowns', () => {
  const line = trafficCountLine(
    trafficCounts(
      [
        alert({ type: 'ACCIDENT', reportedAt: now.toISOString() }),
        alert({ type: 'HAZARD', reportedAt: now.toISOString() }),
        alert({ type: 'POLICE', reportedAt: now.toISOString() }),
      ],
      [
        { street: 'US 290', speedKmh: 10, delaySeconds: 60, line: [], level: 3 },
        { street: 'SH 21', speedKmh: 20, delaySeconds: 30, line: [], level: 2 },
      ],
      [{ route: 'SH 95', delay: false, kind: 'crash', from: '', to: '', detail: 'crash' }],
    ),
  );
  assert.equal(line, '3 crashes/hazards, 1 police, 2 slowdowns');
});

test('the rotation keeps the five newest Waze alerts and fills with DriveTexas', () => {
  const alerts = [0, 1, 2, 3, 4, 5].map((minute) =>
    alert({
      type: minute === 0 ? 'POLICE' : 'HAZARD',
      subtype: minute === 1 ? 'HAZARD_ON_SHOULDER_CAR_STOPPED' : '',
      street: `Road ${minute}`,
      reportedAt: new Date(now.getTime() - minute * 60000).toISOString(),
    }),
  );
  const five = latestTrafficReports(alerts, [], now);
  assert.equal(five.length, 5);
  assert.equal(five[0].street, 'Road 0');
  assert.equal(five[0].kind, 'police');
  assert.equal(five[1].label, 'Car stopped on shoulder');
  assert.equal(five[0].town, 'Bastrop');
  assert.equal(five[0].pin, 0);
  assert.equal(five.some((slide) => slide.street === 'Road 5'), false);

  const txdot: TrafficAlert = {
    route: 'SH 71',
    delay: false,
    kind: 'crash',
    from: 'Bastrop',
    to: 'Smithville',
    detail: 'crash reported',
  };
  const filled = latestTrafficReports(alerts.slice(0, 2), [txdot], now);
  assert.equal(filled.length, 3);
  assert.equal(filled[2].label, 'Crash');
  assert.equal(filled[2].street, 'SH 71');
  assert.equal(filled[2].ago, 'DriveTexas');
  assert.equal(filled[2].pin, null);
});

test('the board opens with Right now, then only the last 3 hours', () => {
  const alerts = [
    alert({ type: 'ACCIDENT', street: 'US 290', reportedAt: new Date(now.getTime() - 20 * 60000).toISOString() }),
    alert({ type: 'JAM', subtype: 'JAM_HEAVY_TRAFFIC', street: 'US 290', reportedAt: new Date(now.getTime() - 40 * 60000).toISOString() }),
    alert({ type: 'POLICE', street: 'SH 95', reportedAt: new Date(now.getTime() - 4 * 60 * 60000).toISOString() }),
    alert({ type: 'HAZARD', street: 'Main Street', reportedAt: new Date(now.getTime() - 2 * 60 * 60000).toISOString() }),
  ];
  const jams = [{ street: 'US 290', speedKmh: 8, delaySeconds: 400, level: 4, line: [] as [number, number][] }];
  const nowSlide = trafficNowSlide(alerts, jams, new Date(now.getTime() - 12 * 60000).toISOString(), now);
  assert.equal(nowSlide.label, 'Right now');
  assert.match(nowSlide.street, /1 crash/);
  assert.match(nowSlide.street, /2 stopped or heavy/);
  assert.match(nowSlide.street, /1 hazard/);
  assert.match(nowSlide.street, /1 police/);
  assert.match(nowSlide.street, /Worst on US 290/);
  assert.equal(nowSlide.ago, 'Updated 12 min ago');
  assert.equal(nowSlide.pin, null);

  const recent = recentTrafficReports(alerts, now);
  assert.deepEqual(recent.slides.map((slide) => slide.street), ['US 290', 'US 290', 'Main Street']);
  assert.equal(recent.alerts.some((item) => item.street === 'SH 95'), false);
  assert.deepEqual(recent.slides.map((slide) => slide.pin), [0, 1, 2]);

  const clear = trafficNowSlide([], [], now.toISOString(), now);
  assert.equal(clear.street, 'Traffic is clear');
  assert.equal(clear.ago, 'Updated just now');
  assert.equal(recentTrafficReports([], now).slides.length, 0);
});

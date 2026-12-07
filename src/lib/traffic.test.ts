import assert from 'node:assert/strict';
import test from 'node:test';
import './trafficBoard.test.ts';
import { isTrafficAccident, trafficQuietDetail, trafficReport, type TrafficAlert } from './traffic.ts';

function alert(route: string, detail: string, kind: TrafficAlert['kind']): TrafficAlert {
  return { route, delay: false, kind, from: 'From', to: 'To', detail };
}

test('construction and a closure are not traffic accidents', () => {
  assert.equal(isTrafficAccident('Motorists should expect delays. Highway widening project.'), false);
  assert.equal(isTrafficAccident('ACP Overlay'), false);
  assert.equal(isTrafficAccident('All lanes closed. Road closed to all traffic.'), false);
  assert.equal(isTrafficAccident('Stalled vehicle on the shoulder.'), false);
  assert.equal(isTrafficAccident('Vehicle crash near Tucker Hill Lane.'), true);
  assert.equal(isTrafficAccident('Two-vehicle accident.'), true);
  assert.equal(isTrafficAccident('Multiple crashes reported.'), true);
  assert.equal(isTrafficAccident('Collision blocking the right lane.'), true);
});

test('an empty DriveTexas file is none reported on the four roads', () => {
  const report = trafficReport([], '4:21 PM CT');
  assert.equal(report.label, 'None reported');
  assert.equal(report.detail, trafficQuietDetail);
  assert.equal(report.href, '/traffic');
  assert.equal(report.title, 'DriveTexas · checked 4:21 PM CT');
  assert.equal(report.crashes.length, 0);
});

test('construction on SH 71 does not count as a crash', () => {
  const report = trafficReport(
    [
      alert('SH 71', 'Motorists should expect delays. Bridge and overpass work at Tucker Hill Lane.', 'work'),
      alert('US 290', 'Lane closure for construction. Motorists should expect delays.', 'work'),
    ],
    '4:21 PM CT',
  );
  assert.equal(report.label, 'None reported');
  assert.equal(report.detail, trafficQuietDetail);
  assert.equal(report.crashes.length, 0);
});

test('a closure is listed apart from the crash count', () => {
  const report = trafficReport(
    [alert('SH 21', 'Road closed to all traffic.', 'closure')],
    '4:21 PM CT',
  );
  assert.equal(report.label, 'None reported');
  assert.equal(report.closures.length, 1);
  assert.equal(report.closures[0].route, 'SH 21');
  assert.equal(report.crashes.length, 0);
});

test('crashes on the four roads count, and other roads do not', () => {
  const report = trafficReport(
    [
      alert('FM 969', 'Vehicle crash.', 'crash'),
      alert('SH 95', 'Collision blocking a lane.', 'crash'),
      alert('US 290', 'Accident.', 'crash'),
      alert('US 290', 'Second crash on the same highway.', 'crash'),
      alert('SH 71', 'Stalled vehicle.', 'crash'),
    ],
    '9:05 AM CT',
  );
  assert.equal(report.label, '3');
  assert.equal(report.detail, 'SH 95, US 290');
  assert.equal(report.crashes.length, 3);
  assert.equal(report.other.length, 1);
  assert.equal(report.other[0].detail, 'Stalled vehicle.');
});

test('roads are named in highway order', () => {
  const report = trafficReport(
    [
      alert('US 290', 'Crash.', 'crash'),
      alert('SH 21', 'Wreck.', 'crash'),
      alert('SH 71', 'Accident.', 'crash'),
    ],
    '1:00 PM CT',
  );
  assert.equal(report.label, '3');
  assert.equal(report.detail, 'SH 71, SH 21, US 290');
});

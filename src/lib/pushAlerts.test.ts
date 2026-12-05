import assert from 'node:assert/strict';
import test from 'node:test';
import { nwsWarnings, underHourlyCap, urgentBreaking } from './pushAlerts.ts';

test('only Tornado, Severe Thunderstorm, and Flash Flood warnings are pushes', () => {
  const items = nwsWarnings([
    { id: 'urn:oid:tornado', properties: { event: 'Tornado Warning', headline: 'Tornado Warning for Bastrop County' } },
    { id: 'urn:oid:flood', properties: { event: 'Flash Flood Warning', headline: 'Flash Flood Warning' } },
    { id: 'urn:oid:storm', properties: { event: 'Severe Thunderstorm Warning', headline: 'Severe Thunderstorm Warning' } },
    { id: 'urn:oid:watch', properties: { event: 'Tornado Watch', headline: 'Tornado Watch' } },
    { id: 'urn:oid:wind', properties: { event: 'Wind Advisory', headline: 'Wind Advisory' } },
  ]);
  assert.deepEqual(items.map((item) => item.title), ['Tornado Warning', 'Flash Flood Warning', 'Severe Thunderstorm Warning']);
  assert.equal(items[0].url, '/weather');
});

test('breaking pushes stay on clearly urgent headlines', () => {
  const items = urgentBreaking([
    { title: 'Crews evacuate a neighborhood after a plant fire', href: '/news/example' },
    { title: 'City council meets Tuesday', href: '/news/meeting' },
    { title: 'Flash flood closes a low water crossing', href: '/news/flood' },
  ]);
  assert.equal(items.length, 2);
  assert.match(items[0].body, /evacuate/);
  assert.match(items[1].body, /Flash flood/);
});

test('a subscriber is capped at three pushes an hour', () => {
  const now = Date.parse('2026-12-05T22:00:00Z');
  const recent = ['2026-12-05T21:10:00Z', '2026-12-05T21:20:00Z', '2026-12-05T21:40:00Z'];
  assert.equal(underHourlyCap(recent, now), false);
  assert.equal(underHourlyCap(recent.slice(0, 2), now), true);
  assert.equal(underHourlyCap(['2026-12-05T20:00:00Z'], now), true);
});

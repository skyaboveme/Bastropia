import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTodayBrief, todayDateLabel, type TodayBurn } from './todayBrief.ts';

const burn: TodayBurn = { status: 'No burn ban', sub: 'Checked Dec 3', tone: 'ok' };

test('date label uses the Chicago calendar day', () => {
  assert.equal(todayDateLabel(new Date('2026-12-04T18:00:00Z')), 'Friday, Dec 4');
  assert.equal(todayDateLabel(new Date('2026-12-04T05:30:00Z')), 'Thursday, Dec 3');
});

test('a full brief keeps each piece and changes with the day', () => {
  const brief = buildTodayBrief({
    now: new Date('2026-12-04T18:00:00Z'),
    weather: { temp: 72.4, sky: 'Partly cloudy', town: 'Bastrop', high: 78, low: 51 },
    alerts: [{ event: 'Freeze Warning' }],
    story: { title: 'Bridge reopens', href: '/news/bridge' },
    events: [
      { title: 'Tree lighting', href: '/events/tree', when: '6:00 PM' },
      { title: 'Market', href: '/events/market', when: '9:00 AM' },
      { title: 'Choir', href: '/events/choir', when: '7:00 PM' },
    ],
    burn,
    schools: { label: 'Closed', detail: 'Bastrop' },
  });
  assert.equal(brief.dateLabel, 'Friday, Dec 4');
  assert.equal(brief.weather?.label, '72° Partly cloudy');
  assert.equal(brief.weather?.detail, 'Bastrop · H 78° · L 51°');
  assert.equal(brief.alert?.label, 'Freeze Warning');
  assert.equal(brief.story?.href, '/news/bridge');
  assert.equal(brief.events.length, 2);
  assert.equal(brief.moreEvents, 1);
  assert.equal(brief.schools?.label, 'Schools closed');
  assert.equal(brief.schools?.detail, 'Bastrop');
  assert.equal(brief.links.map((link) => link.href).join(','), '/scores,/this-weekend');
});

test('missing pieces are omitted', () => {
  const brief = buildTodayBrief({
    now: new Date('2026-12-04T18:00:00Z'),
    weather: null,
    alerts: null,
    story: { title: '  ', href: '/news/nope' },
    events: [{ title: '', href: '/events/blank', when: '' }],
    burn: { status: '  ', sub: '', tone: 'ok' },
    schools: { label: 'Check districts', detail: 'Page did not load' },
  });
  assert.equal(brief.weather, null);
  assert.equal(brief.alert, null);
  assert.equal(brief.story, null);
  assert.equal(brief.events.length, 0);
  assert.equal(brief.moreEvents, 0);
  assert.equal(brief.burn, null);
  assert.equal(brief.schools, null);
  assert.equal(brief.dateLabel, 'Friday, Dec 4');
  assert.equal(brief.links.length, 2);
});

test('a normal school day stays, and an empty alert list stays hidden', () => {
  const brief = buildTodayBrief({
    now: new Date('2026-12-05T18:00:00Z'),
    weather: { temp: 60, sky: 'Clear', town: 'Bastrop', high: 60, low: 60 },
    alerts: [],
    story: null,
    events: [],
    burn,
    schools: { label: 'Normal day', detail: '4 districts' },
  });
  assert.equal(brief.dateLabel, 'Saturday, Dec 5');
  assert.equal(brief.alert, null);
  assert.equal(brief.weather?.detail, 'Bastrop');
  assert.equal(brief.schools?.label, 'Schools open');
  assert.equal(brief.schools?.detail, '');
  assert.equal(brief.burn?.label, 'No burn ban');
});

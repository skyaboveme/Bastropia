import assert from 'node:assert/strict';
import test from 'node:test';
import { menuPreviewLines, weatherMenuLine, type MenuPreviewInput } from './menuPreviews.ts';

const now = new Date('2026-12-11T18:00:00Z');

function input(overrides: Partial<MenuPreviewInput> = {}): MenuPreviewInput {
  return {
    now,
    town: '',
    todayKey: '2026-12-11',
    weekday: 5,
    stories: [
      { title: 'County desk lead', place: 'Bastrop County', date: new Date('2026-12-11T16:00:00Z') },
      { title: 'Elgin clinic drive', place: 'Elgin', date: new Date('2026-12-11T15:00:00Z') },
      { title: 'This day in 1890', place: 'Bastrop', date: new Date('2026-12-11T17:00:00Z'), history: true },
    ],
    guides: [
      { title: 'Moving to Bastrop County', updated: new Date('2026-12-01T00:00:00Z'), towns: ['Bastrop'] },
      { title: 'A weekend in Elgin', updated: new Date('2026-12-08T00:00:00Z'), towns: ['Elgin'] },
    ],
    events: [
      {
        title: 'Tree lighting',
        start: new Date('2026-12-12T01:00:00Z'),
        city: 'Bastrop',
        schedule: 'timed',
        featured: true,
      },
      {
        title: 'Elgin market',
        start: new Date('2026-12-13T18:00:00Z'),
        city: 'Elgin',
        schedule: 'timed',
      },
    ],
    jobTotal: 1209,
    jobsInTown: 0,
    weather: null,
    gas: { county: '$2.84 at Circle K, Cedar Creek' },
    cattle: { price: 407.61, week: '2026-11-29/2026-12-05' },
    churches: { total: 162, inTown: 0 },
    homes: { total: 14, inTown: 0 },
    nextCourt: '2026-12-14',
    eats: [],
    ...overrides,
  };
}

test('the front page leads with what is new, and history does not take the slot', () => {
  const lines = menuPreviewLines(input());
  assert.equal(lines['/'], '2 new today. County desk lead');
  assert.equal(lines['/news'], 'County desk lead');
});

test('a chosen town prefers that town’s story, event, guide, and jobs', () => {
  const lines = menuPreviewLines(input({ town: 'Elgin', jobsInTown: 183, churches: { total: 162, inTown: 40 }, homes: { total: 14, inTown: 3 } }));
  assert.equal(lines['/news'], 'Elgin clinic drive');
  assert.equal(lines['/'], 'Elgin clinic drive');
  assert.match(lines['/events'], /^Elgin market\./);
  assert.match(lines['/this-weekend'], /Elgin market/);
  assert.equal(lines['/guides'], 'A weekend in Elgin');
  assert.equal(lines['/jobs'], '183 openings in Elgin');
  assert.equal(lines['/churches'], '40 churches in Elgin');
  assert.equal(lines['/homes'], '3 new in Elgin');
});

test('county cards use the snapshot figures and the next court date', () => {
  const lines = menuPreviewLines(input());
  assert.equal(lines['/jobs'], '1,209 openings in Bastrop County');
  assert.equal(lines['/gas'], '$2.84 at Circle K, Cedar Creek');
  assert.match(lines['/cattle'], /\$407\.61 per cwt/);
  assert.equal(lines['/churches'], '162 churches in the county');
  assert.equal(lines['/homes'], '14 new listings this week');
  assert.match(lines['/government'], /December 14/);
  assert.match(lines['/this-weekend'], /^2 this weekend\. Tree lighting/);
});

test('a past special stays off the eats card, and today’s offer is named', () => {
  const quiet = menuPreviewLines(input({
    eats: [{ name: 'Old special', city: 'Bastrop', what: 'Taco Tuesday', days: [2], until: '2026-11-22' }],
  }));
  assert.equal(quiet['/eats'], undefined);
  const lines = menuPreviewLines(input({
    eats: [{ name: 'Bastrop Beer Company', city: 'Bastrop', what: 'Happy hour', time: '3:00–6:00 p.m.', days: [5] }],
  }));
  assert.equal(lines['/eats'], 'Bastrop Beer Company: Happy hour, 3:00–6:00 p.m.');
});

test('weather keeps the alert in front of the temperature', () => {
  assert.equal(
    weatherMenuLine({ temp: 41, condition: 'clear', high: 62, low: 33, alert: 'Dense fog advisory' }),
    'Dense fog advisory. 41° and clear. High 62°, low 33°.',
  );
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { isWorshipListing, selectWeekendFeatures } from './events.ts';
import { rememberedSchool, schoolSummary, type SchoolDay } from './interruptions.ts';
import { freezeWatchLabel, roadCopy, schoolCopy, weatherCopy, weekendAnswer, weekendPickLines, withMatinee } from './pageAnswers.ts';
import type { Forecast } from './weather.ts';

function day(status: SchoolDay['status'], fromMemory = false): SchoolDay {
  return {
    name: 'Bastrop ISD',
    short: 'Bastrop',
    href: 'https://www.bisdtx.org/',
    status,
    label: status === 'normal' ? 'Normal day' : 'Not posted',
    note: 'note',
    checkedAt: fromMemory ? '2026-12-01T18:00:00.000Z' : '2026-12-02T18:00:00.000Z',
    fromMemory,
  };
}

test('a failed school check with no saved reading is not a normal day', () => {
  const summary = schoolSummary([day('unknown'), day('normal'), day('normal'), day('normal')]);
  assert.equal(summary.label, 'Check districts');
  assert.notEqual(summary.label, 'Normal day');
});

test('a saved school reading is labeled as a last reading', () => {
  const summary = schoolSummary([day('normal', true), day('normal', true), day('normal', true), day('normal', true)]);
  assert.equal(summary.label, 'Check districts');
  assert.equal(summary.detail, 'Last reading');
});

test('a live normal day still says normal', () => {
  const summary = schoolSummary([day('normal'), day('normal'), day('normal'), day('normal')]);
  assert.equal(summary.label, 'Normal day');
});

test('a missed DriveTexas read does not invent a clear road report', () => {
  const copy = roadCopy({ roads: [], closures: [], loaded: false }, new Date('2026-12-02T18:00:00Z'));
  assert.match(copy.answer, /did not load/);
  assert.doesNotMatch(copy.answer, /no road closures/);
});

function forecastWithLows(lows: { date: string; low: number; hasLow?: boolean }[]): Forecast {
  return {
    town: 'Smithville',
    temp: 48,
    feels: 46,
    humidity: 40,
    wind: 8,
    code: 1,
    isDay: true,
    scene: 'sunny',
    daily: lows.map((day) => ({
      date: day.date,
      high: 55,
      low: day.low,
      hasHigh: true,
      hasLow: day.hasLow !== false,
      code: 1,
      rain: 0,
      inches: 0,
    })),
  };
}

test('freeze watch names the first night at or below 32 for the selected town', () => {
  const label = freezeWatchLabel(forecastWithLows([
    { date: '2026-12-22', low: 40 },
    { date: '2026-12-23', low: 29 },
    { date: '2026-12-24', low: 27 },
  ]));
  assert.equal(label, 'Freeze watch: Wed, Dec 23 (29°)');
});

test('freeze watch includes a low of exactly 32 and skips a night with no low', () => {
  assert.equal(
    freezeWatchLabel(forecastWithLows([{ date: '2026-12-23', low: 32 }])),
    'Freeze watch: Wed, Dec 23 (32°)',
  );
  assert.equal(freezeWatchLabel(forecastWithLows([{ date: '2026-12-23', low: 20, hasLow: false }])), null);
  assert.equal(freezeWatchLabel(forecastWithLows([{ date: '2026-12-23', low: 33 }])), null);
  assert.equal(freezeWatchLabel(null), null);
});

test('a missed forecast does not invent a temperature', () => {
  const copy = weatherCopy(null, [], new Date('2026-12-02T18:00:00Z'));
  assert.match(copy.answer, /did not load/);
  assert.doesNotMatch(copy.answer, /\d+°/);
});

test('weather town FAQ no longer tells readers to use town buttons', () => {
  const copy = weatherCopy(null, [], new Date('2026-12-02T18:00:00Z'));
  const faq = copy.faqs.find((item) => item.q === 'Is the weather different in Smithville or Cedar Creek?');
  assert.ok(faq);
  assert.match(faq.a, /town menu/);
  assert.doesNotMatch(faq.a, /town buttons/);
});

function listing(title: string, start: string, schedule = 'timed') {
  return { title, start: new Date(start), schedule };
}

test('weekend features prefer the named Dec 4–6 listings over earlier rows', () => {
  const rows = [
    listing('Hypothermia: Safety Training and More', '2026-12-04T09:00:00-06:00'),
    listing("Elgin ISD Elementary Schools' Downtown Winter Concert", '2026-12-04T18:00:00-06:00'),
    listing('Musical: Annie', '2026-12-04T19:30:00-06:00'),
    listing('Christmas on the Katy Line', '2026-12-05T00:00:00-06:00', 'all-day'),
    listing('Christmas on the Katy Line & Lighted Parade 2026', '2026-12-05T10:00:00-06:00'),
    listing('Holiday by the Tracks Lighted Christmas Parade', '2026-12-05T18:00:00-06:00'),
    listing('Art After Dark- Holiday Bash!', '2026-12-05T00:00:00-06:00', 'all-day'),
    listing('Musical: Annie', '2026-12-06T14:30:00-06:00'),
  ];
  const picks = selectWeekendFeatures(rows);
  assert.deepEqual(picks.map((row) => row.title), [
    "Elgin ISD Elementary Schools' Downtown Winter Concert",
    'Musical: Annie',
    'Christmas on the Katy Line & Lighted Parade 2026',
  ]);
  assert.equal(picks[1].start.toISOString(), rows[2].start.toISOString());
});

test('a weekend with none of the named listings does not invent biggest events', () => {
  const answer = weekendAnswer({
    keys: ['2026-12-04', '2026-12-06'],
    picks: [],
    count: 4,
    weather: null,
    now: new Date('2026-12-02T18:00:00Z'),
  });
  assert.match(answer, /featured listings are not on this calendar/);
  assert.doesNotMatch(answer, /biggest events/);
});

test('worship filter leaves holiday events and removes church services', () => {
  const worship = (title: string) => isWorshipListing({ data: { title } } as never);
  assert.equal(worship('Calvary Baptist Church Sunday Worship'), true);
  assert.equal(worship('Elgin Seventh-day Adventist Church Saturday Worship'), true);
  assert.equal(worship('Holiday by the Tracks Lighted Christmas Parade'), false);
  assert.equal(worship('Musical: Annie'), false);
  assert.equal(worship('Art After Dark- Holiday Bash!'), false);
});

test('three picks keep the matinee inside Annie and the comma-and before the last event', () => {
  const annieWhen = withMatinee('Friday, December 4, 7:30 PM', 'Sunday, December 6, 2:30 PM');
  const picks = [
    {
      title: "Elgin ISD Elementary Schools' Downtown Winter Concert",
      city: 'Elgin',
      when: 'Friday, December 4, 6:00 PM',
    },
    { title: 'Musical: Annie', city: 'Bastrop', when: annieWhen },
    {
      title: 'Christmas on the Katy Line & Lighted Parade 2026',
      city: 'Smithville',
      when: 'Saturday, December 5, 10:00 AM',
    },
  ];
  const joined = weekendPickLines(picks);
  const answer = weekendAnswer({
    keys: ['2026-12-04', '2026-12-05', '2026-12-06'],
    picks,
    count: 40,
    weather: null,
    now: new Date('2026-12-02T18:00:00Z'),
  });
  assert.match(annieWhen, /with a matinee/);
  assert.doesNotMatch(annieWhen, /and a matinee/);
  assert.match(joined, /with a matinee/);
  assert.match(joined, /PM, and Christmas/);
  assert.doesNotMatch(joined, /and a matinee/);
  assert.match(answer, /with a matinee/);
  assert.match(answer, /PM, and Christmas/);
  assert.doesNotMatch(answer, /and a matinee/);
  assert.equal(joined, weekendPickLines(picks));
});

test('a saved normal reading is not labeled a normal day', () => {
  const saved = rememberedSchool(
    { name: 'Bastrop ISD', short: 'Bastrop', href: 'https://www.bisdtx.org/' },
    {
      status: 'normal',
      label: 'Normal day',
      note: 'No closing or delay is posted on the district homepage.',
      checkedAt: '2026-12-01T19:45:00.000Z',
    },
  );
  const live = (name: string, short: string): SchoolDay => ({
    name,
    short,
    href: 'https://example.test/',
    status: 'normal',
    label: 'Normal day',
    note: 'No closing or delay is posted on the district homepage.',
    checkedAt: '2026-12-02T18:00:00.000Z',
    fromMemory: false,
  });
  assert.equal(saved.label, 'Live check failed');
  assert.equal(saved.fromMemory, true);
  assert.match(saved.note, /^Last reading, /);
  assert.match(saved.note, /No closing or delay is posted on the district homepage\./);
  assert.doesNotMatch(saved.label, /Normal day/);
  const copy = schoolCopy([saved, live('Smithville ISD', 'Smithville'), live('McDade ISD', 'McDade')], new Date('2026-12-02T20:00:00Z'));
  const faq = copy.faqs.find((item) => item.q === 'Is Bastrop ISD closed today?');
  assert.ok(faq);
  assert.match(copy.answer, /Bastrop ISD: live check failed/);
  assert.match(copy.answer, /Smithville ISD: normal day/);
  assert.doesNotMatch(copy.answer, /Bastrop ISD: normal day/);
  assert.match(faq.a, /the live check failed\. Last reading, /);
  assert.doesNotMatch(faq.a, /Normal day/);
  const summary = schoolSummary([saved, live('Smithville ISD', 'Smithville'), live('McDade ISD', 'McDade'), live('Elgin ISD', 'Elgin')]);
  assert.notEqual(summary.label, 'Normal day');
});

test('weekend answer omits weather when the forecast is missing', () => {
  const answer = weekendAnswer({
    keys: ['2026-12-04', '2026-12-05', '2026-12-06'],
    picks: [{ title: 'Parade', city: 'Smithville', when: 'Saturday, December 6, 6:30 PM' }],
    count: 1,
    weather: null,
    now: new Date('2026-12-02T18:00:00Z'),
  });
  assert.doesNotMatch(answer, /Weather:/);
  assert.match(answer, /Parade, Smithville/);
});

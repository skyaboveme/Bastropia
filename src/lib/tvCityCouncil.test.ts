import assert from 'node:assert/strict';
import { test } from 'node:test';
import schedule from '../data/tv-schedule.json' with { type: 'json' };
import rawCatalog from '../data/tv-catalog.json' with { type: 'json' };
import { youtubeChannels } from '../data/youtubeChannels.ts';
import { createGrid, resolveLocalPool, slimCatalog, type GridVideo, type TvScheduleFile } from './tvGrid.ts';
import {
  CITY_COUNCIL_CITIES,
  CITY_COUNCIL_RECORDINGS,
  councilPlaylist,
  councilVideoIds,
  filterCouncilRecordings,
  formatCouncilDuration,
  formatMeetingDate,
  latestCouncilRecording,
  youtubeThumb,
} from './tvCityCouncil.ts';

const catalog = slimCatalog(rawCatalog as never);
const sched = schedule as unknown as TvScheduleFile;
const local: GridVideo[] = [
  { source: 'youtube', videoId: 'dailyxxxxxxx', title: 'Bastropia Daily | Monday', durationSeconds: 120, published: '2026-12-21T06:30:00-06:00' },
];

test('stores 32 verified official recordings across Bastrop, Elgin and Smithville', () => {
  assert.equal(CITY_COUNCIL_RECORDINGS.length, 32);
  assert.deepEqual(
    CITY_COUNCIL_CITIES.map((c) => [c.city, c.channelId, CITY_COUNCIL_RECORDINGS.filter((r) => r.city === c.city).length]),
    [
      ['Bastrop', 'UCeI3MYcqXy8CPUt5UhA7bpw', 10],
      ['Elgin', 'UC3OGBV_loV0Nr3AqM1jJTzA', 11],
      ['Smithville', 'UCN7rJz0wVkS4zWV9EvKcH5w', 11],
    ],
  );
  assert.equal(new Set(CITY_COUNCIL_RECORDINGS.map((r) => r.youtubeId)).size, 32);
  assert.equal(CITY_COUNCIL_RECORDINGS.find((r) => r.city === 'Bastrop')?.meetingDate, '2026-12-16');
  assert.equal(filterCouncilRecordings('Elgin')[0]?.meetingDate, '2026-12-01');
  assert.equal(filterCouncilRecordings('Smithville')[0]?.meetingDate, '2026-12-14');
});

test('city filters keep All, Bastrop, Elgin and Smithville recordings apart', () => {
  assert.equal(filterCouncilRecordings('all').length, 32);
  assert.ok(filterCouncilRecordings('Bastrop').every((r) => r.city === 'Bastrop'));
  assert.ok(filterCouncilRecordings('Elgin').every((r) => r.city === 'Elgin'));
  assert.ok(filterCouncilRecordings('Smithville').every((r) => r.city === 'Smithville'));
  assert.equal(councilPlaylist('Bastrop').length, 10);
  assert.equal(latestCouncilRecording('all')?.videoId, 'aim3DXl2UIQ');
  assert.equal(latestCouncilRecording('Elgin')?.videoId, 'pz-rUJenUYM');
  assert.equal(latestCouncilRecording('Smithville')?.videoId, '9eiRVD7qaDQ');
});

test('council cards carry YouTube thumbs, dates, durations and official channel credits', () => {
  const latest = latestCouncilRecording('all')!;
  assert.equal(latest.poster, youtubeThumb('aim3DXl2UIQ'));
  assert.equal(latest.sourceLabel, 'City of Bastrop');
  assert.match(latest.channelUrl, /youtube\.com/);
  assert.equal(formatMeetingDate('2026-12-16'), 'Dec 16, 2026');
  assert.equal(formatCouncilDuration(4744), '1:19:04');
  assert.equal(formatCouncilDuration(0), '');
});

test('YouTube channel registry includes the three official city council channels', () => {
  const ids = Object.fromEntries(youtubeChannels.map((c) => [c.id, c.channelId]));
  assert.equal(ids['city-bastrop'], 'UCeI3MYcqXy8CPUt5UhA7bpw');
  assert.equal(ids['city-elgin'], 'UC3OGBV_loV0Nr3AqM1jJTzA');
  assert.equal(ids['city-smithville'], 'UCN7rJz0wVkS4zWV9EvKcH5w');
});

test('City Council recordings stay out of the 24/7 live schedule loop', () => {
  const ids = councilVideoIds();
  const grid = createGrid(sched, catalog, resolveLocalPool(local));
  const day = grid.at(Date.parse('2026-12-21T18:00:00-06:00'))?.day;
  assert.ok(day);
  const playing = day!.programs.flatMap((p) => p.segments).flatMap((s) => (s.video ? [s.video.videoId] : []));
  assert.ok(playing.length > 0);
  assert.ok(playing.every((id) => !ids.has(id)));
  const catalogKeys = JSON.stringify(rawCatalog);
  for (const id of ids) assert.equal(catalogKeys.includes(id), false);
  const scheduleKeys = JSON.stringify(schedule);
  for (const id of ids) assert.equal(scheduleKeys.includes(id), false);
});

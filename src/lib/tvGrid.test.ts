import assert from 'node:assert/strict';
import { test } from 'node:test';
import schedule from '../data/tv-schedule.json' with { type: 'json' };
import rawCatalog from '../data/tv-catalog.json' with { type: 'json' };
import {
  addDays,
  broadcastDateKey,
  buildBroadcastDay,
  centralParts,
  centralWallToEpoch,
  createGrid,
  dayBounds,
  daypartAt,
  fallbackAt,
  guideForDay,
  guideTime,
  movieNight,
  playingAt,
  resolveLocalPool,
  slimCatalog,
  type GridVideo,
  type TvScheduleFile,
} from './tvGrid.ts';

const sched = schedule as unknown as TvScheduleFile;
const catalog = slimCatalog(rawCatalog as never);
const yt = (id: string, title: string, durationSeconds: number, short = false): GridVideo => ({ source: 'youtube', videoId: id.padEnd(11, 'x'), title, durationSeconds, short });
const videos = [
  yt('daily', 'Bastropia Daily | Friday, Dec. 18, 2026', 130),
  yt('story1', 'Story one | Bastropia Daily', 120),
  yt('story2', 'Story two | Bastropia Daily', 110),
  yt('short1', 'Bastropia Daily in 30 seconds', 30, true),
  yt('short2', 'Another short', 25, true),
];
const pool = resolveLocalPool(videos);
const day = (key: string) => buildBroadcastDay(sched, catalog, pool, key);
const central = (key: string, h: number, m = 0) => centralWallToEpoch(key, h, m);

test('Central wall clock and weekday for an epoch', () => {
  const p = centralParts(Date.UTC(2026, 11, 19, 15, 30)); // CST, UTC-6
  assert.deepEqual([p.dateKey, p.hour, p.minute, p.weekday], ['2026-12-19', 9, 30, 6]);
  const s = centralParts(Date.UTC(2026, 6, 4, 4, 59, 59)); // CDT, UTC-5
  assert.deepEqual([s.dateKey, s.hour, s.weekday], ['2026-07-03', 23, 5]);
  assert.equal(centralParts(Date.UTC(2026, 11, 20, 5, 59)).hour, 23);
});

test('wall times convert correctly across DST', () => {
  assert.equal(central('2026-01-15', 6), Date.UTC(2026, 0, 15, 12));
  assert.equal(central('2026-07-15', 6), Date.UTC(2026, 6, 15, 11));
  // Spring forward 2026-03-08: 1:59 CST then 3:00 CDT.
  assert.equal(central('2026-03-08', 1, 59), Date.UTC(2026, 2, 8, 7, 59));
  assert.equal(central('2026-03-08', 3), Date.UTC(2026, 2, 8, 8));
  // Fall back 2026-11-01: 1:00 happens twice; the first one is chosen.
  assert.equal(central('2026-11-01', 1), Date.UTC(2026, 10, 1, 6));
  assert.equal(central('2026-11-01', 6), Date.UTC(2026, 10, 1, 12));
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('before 6 AM Central still belongs to the previous broadcast day', () => {
  assert.equal(broadcastDateKey(central('2026-12-19', 5, 59)), '2026-12-18');
  assert.equal(broadcastDateKey(central('2026-12-19', 6)), '2026-12-19');
  assert.equal(broadcastDateKey(central('2026-12-20', 0, 30)), '2026-12-19');
  assert.equal(broadcastDateKey(central('2026-12-19', 23, 59)), '2026-12-19');
});

test('daypart boundaries land on 6 AM, 9 AM, 5 PM and 10 PM', () => {
  assert.equal(daypartAt(central('2026-12-19', 5, 59)), 'late-night');
  assert.equal(daypartAt(central('2026-12-19', 6)), 'morning-news');
  assert.equal(daypartAt(central('2026-12-19', 8, 59)), 'morning-news');
  assert.equal(daypartAt(central('2026-12-19', 9)), 'daytime-classics');
  assert.equal(daypartAt(central('2026-12-19', 16, 59)), 'daytime-classics');
  assert.equal(daypartAt(central('2026-12-19', 17)), 'evening-primetime');
  assert.equal(daypartAt(central('2026-12-19', 21, 59)), 'evening-primetime');
  assert.equal(daypartAt(central('2026-12-19', 22)), 'late-night');
  const d = day('2026-12-19');
  const at = (h: number, m = 0) => playingAt(d, central(h < 6 ? '2026-12-20' : '2026-12-19', h, m))!.program!;
  assert.equal(at(6).daypart, 'morning-news');
  assert.equal(at(9).daypart, 'daytime-classics');
  assert.equal(at(17).daypart, 'evening-primetime');
  assert.equal(at(22).daypart, 'late-night');
  assert.equal(at(5, 30).daypart, 'late-night');
});

test('programs and segments tile the broadcast day with no gaps', () => {
  for (const key of ['2026-12-19', '2026-12-20', '2026-03-07', '2026-03-08', '2026-11-01', '2026-10-31']) {
    const d = day(key);
    assert.equal(d.startMs, dayBounds(key).startMs);
    assert.equal(d.segments[0].startMs, d.startMs);
    assert.equal(d.segments[d.segments.length - 1].endMs, d.endMs);
    for (let i = 1; i < d.segments.length; i += 1) assert.equal(d.segments[i].startMs, d.segments[i - 1].endMs, `${key} gap at ${i}`);
    for (let i = 1; i < d.programs.length; i += 1) assert.equal(d.programs[i].startMs, d.programs[i - 1].endMs, `${key} program gap at ${i}`);
    for (const s of d.segments) assert.ok(s.endMs > s.startMs, `${key} empty segment ${s.id}`);
  }
});

test('DST days are 23 and 25 hours long and stay gap-free', () => {
  const spring = day('2026-03-07');
  assert.equal((spring.endMs - spring.startMs) / 3_600_000, 23);
  const fall = day('2026-10-31');
  assert.equal((fall.endMs - fall.startMs) / 3_600_000, 25);
  // Hard starts stay on local wall time either side of the change.
  const sunday = day('2026-03-08');
  const six = playingAt(sunday, central('2026-03-08', 18))!;
  assert.equal(centralParts(six.seg.startMs).hour, 18);
  assert.equal(guideTime(six.seg.startMs), '6 PM');
});

test('hard starts at 6 AM, 6 PM and 7 PM never move, and programs are never cut', () => {
  for (const key of ['2026-12-14', '2026-12-18', '2026-12-19', '2026-12-20', '2026-03-07']) {
    const d = day(key);
    for (const [h, name] of [[6, 'Morning News'], [18, ''], [19, '']] as const) {
      const p = d.programs.find((x) => x.startMs === central(key, h));
      assert.ok(p, `${key} has a program at ${h}:00`);
      if (name) assert.equal(p.title, name);
    }
    for (const p of d.programs) for (const s of p.segments) if (s.type === 'video' && s.video?.r2) {
      assert.equal(s.endMs - s.startMs, Math.round(s.video.durationSeconds) * 1000, 'a program is never shortened');
      assert.ok(s.endMs <= p.endMs);
    }
  }
});

test('weekday movie themes and 7 PM movies', () => {
  const themes: Record<string, string> = {
    '2026-12-14': 'Classic Comedy Monday',
    '2026-12-15': 'Mystery & Noir Tuesday',
    '2026-12-16': 'Western Wednesday',
    '2026-12-17': 'Sci-Fi & Creature Feature Thursday',
    '2026-12-18': 'Family Classic Friday',
    '2026-12-19': 'Saturday Night Movie',
    '2026-12-20': 'Sunday Night Movie',
  };
  for (const [key, theme] of Object.entries(themes)) {
    assert.equal(movieNight(sched, key)!.theme, theme);
    const d = day(key);
    const p = playingAt(d, central(key, 19))!;
    assert.equal(p.program!.isMovie, true);
    assert.equal(p.program!.subtitle, theme);
    assert.equal(p.program!.endMs - p.program!.startMs, 2 * 3_600_000);
    assert.equal(p.seg.video?.r2, true);
    const rotation = movieNight(sched, key)!.rotation.map((id) => id.replace('r2:', ''));
    assert.ok(rotation.some((r) => p.seg.video!.videoId === `r2:${r}`), `${key} plays a movie from its theme`);
    assert.ok(p.seg.video!.src!.startsWith('https://media.bastropia.com/shows/classic-movies/'));
  }
  // Meet John Doe (123 min) does not fit a 2-hour 7 PM window, so Friday gets the other Friday movie.
  assert.match(playingAt(day('2026-12-18'), central('2026-12-18', 19))!.seg.title, /Santa Claus/);
  // The same weekday rotates week to week.
  const a = playingAt(day('2026-12-14'), central('2026-12-14', 19))!.seg.video!.videoId;
  const b = playingAt(day('2026-12-21'), central('2026-12-21', 19))!.seg.video!.videoId;
  assert.notEqual(a, b);
});

test('weekend prime time uses the weekend slots; Sunday 6 PM adds Week Ahead', () => {
  const fri = day('2026-12-18');
  const sat = day('2026-12-19');
  assert.equal(playingAt(fri, central('2026-12-18', 21))!.program!.title, 'Dragnet');
  assert.equal(playingAt(sat, central('2026-12-19', 21))!.program!.title, 'One Step Beyond');
  const sun = day('2026-12-20');
  assert.match(playingAt(sun, central('2026-12-20', 18))!.program!.title, /Week Ahead/);
  assert.equal(playingAt(sat, central('2026-12-19', 18))!.program!.title, 'Bastropia Daily');
});

test('offset into a program is seconds since its segment started (seek to live)', () => {
  const d = day('2026-12-19');
  const nine = central('2026-12-19', 9);
  const start = playingAt(d, nine)!;
  assert.equal(start.offsetSeconds, 0);
  assert.equal(start.seg.type, 'video');
  assert.equal(start.seg.video!.r2, true);
  const mid = playingAt(d, nine + 300_000 + 500)!;
  assert.equal(mid.seg.id, start.seg.id);
  assert.equal(mid.offsetSeconds, 300.5);
  assert.equal(mid.remainingSeconds, start.seg.durationSeconds - 300.5);
  assert.equal(mid.endsAtMs, start.seg.endMs);
  // Half-open: at the end instant the next segment is current with offset 0.
  const after = playingAt(d, start.seg.endMs)!;
  assert.notEqual(after.seg.id, start.seg.id);
  assert.equal(after.offsetSeconds, 0);
  // The episode is followed by break content, and the next program starts on the half hour.
  assert.equal(playingAt(d, central('2026-12-19', 9, 30))!.program!.title, 'You Bet Your Life');
  assert.equal(playingAt(d, central('2026-12-19', 9, 30) - 1)!.program!.title, 'Burns and Allen');
});

test('everyone gets the same playout and rotations follow the date', () => {
  const again = buildBroadcastDay(sched, catalog, pool, '2026-12-19');
  assert.deepEqual(day('2026-12-19').segments.map((s) => s.id + s.startMs), again.segments.map((s) => s.id + s.startMs));
  const ep = (key: string) => playingAt(day(key), central(key, 11))!.seg.video!.videoId;
  assert.notEqual(ep('2026-12-19'), ep('2026-12-20'));
});

test('local placeholders resolve to the Bastropia pool and bumpers use slates', () => {
  const d = day('2026-12-19');
  const first = playingAt(d, central('2026-12-19', 6))!;
  assert.equal(first.seg.video!.videoId, pool.daily!.videoId, 'morning leads with the latest Daily');
  assert.equal(first.seg.video!.r2, undefined);
  const morning = d.segments.filter((s) => s.startMs < central('2026-12-19', 9) && s.startMs >= central('2026-12-19', 6));
  assert.ok(morning.some((s) => s.type === 'bumper' && s.kind === 'weather'));
  assert.ok(morning.some((s) => s.type === 'video' && s.video!.short));
  assert.ok(morning.every((s) => s.type === 'bumper' || !s.video!.r2), 'morning news never needs R2');
});

test('R2 playback urls come from the media base and the catalog', () => {
  const d = day('2026-12-19');
  const r2 = d.segments.filter((s) => s.video?.r2);
  assert.ok(r2.length > 10);
  for (const s of r2) assert.match(s.video!.src!, /^https:\/\/media\.bastropia\.com\/shows\/.+\.mp4$/);
});

test('guide groups the day into four dayparts with Central start times', () => {
  const g = guideForDay(day('2026-12-19'));
  assert.deepEqual(g.map((x) => x.id), ['morning-news', 'daytime-classics', 'evening-primetime', 'late-night']);
  assert.deepEqual(g.map((x) => x.label), ['Morning News', 'Daytime Classics', 'Evening News & Prime Time', 'Late Night']);
  assert.equal(g[0].entries.length, 3);
  assert.equal(g[1].entries.length, 16);
  assert.equal(g[2].entries.length, 5);
  assert.equal(guideTime(g[1].entries[1].startMs), '9:30 AM');
  assert.equal(guideTime(g[2].entries[2].startMs), '7 PM');
  assert.equal(g[2].entries[2].isMovie, true);
  assert.equal(guideTime(g[3].entries[0].startMs), '10 PM');
  assert.ok(g[3].entries.length >= 8);
  // Not-promotable items are not named in the guide.
  const text = JSON.stringify(g.flatMap((x) => x.entries.map((e) => [e.title, e.subtitle])));
  assert.ok(!/superman/i.test(text));
});

test('grid.at crosses broadcast days at 6 AM Central', () => {
  const grid = createGrid(sched, catalog, pool);
  const before = grid.at(central('2026-12-20', 5, 59))!;
  assert.equal(before.day.dateKey, '2026-12-19');
  const after = grid.at(central('2026-12-20', 6))!;
  assert.equal(after.day.dateKey, '2026-12-20');
  assert.equal(after.now.offsetSeconds, 0);
  const nextSegs = grid.after(central('2026-12-20', 5, 59, ), 3);
  assert.equal(nextSegs.length, 3);
  assert.equal(grid.nextProgram(central('2026-12-19', 9))!.title, 'You Bet Your Life');
  assert.equal(grid.at(Number.NaN), null);
});

test('fallback rotation stays in the failed segment and keeps going without videos', () => {
  const d = day('2026-12-19');
  const failed = playingAt(d, central('2026-12-19', 9, 5))!;
  const t = failed.seg.startMs + 400_000;
  const fb = fallbackAt(failed.seg, failed.program, videos, t);
  assert.equal(fb.fallback, true);
  assert.ok(fb.seg.endMs <= failed.seg.endMs);
  assert.ok(fb.endsAtMs > t && fb.offsetSeconds >= 0);
  assert.ok(!fb.seg.video?.r2);
  // Same moment, same substitute for every viewer.
  assert.equal(fallbackAt(failed.seg, failed.program, videos, t).seg.id, fb.seg.id);
  const empty = fallbackAt(failed.seg, failed.program, [], t);
  assert.equal(empty.seg.type, 'bumper');
  assert.ok(empty.remainingMs > 0 && empty.remainingMs <= 20_000);
  // R2 videos are never used as the substitute.
  const onlyR2 = fallbackAt(failed.seg, failed.program, [{ ...videos[0], r2: true }], t);
  assert.equal(onlyR2.seg.type, 'bumper');
});

test('an empty local pool still produces a gap-free day of slates', () => {
  const d = buildBroadcastDay(sched, catalog, resolveLocalPool([]), '2026-12-19');
  for (let i = 1; i < d.segments.length; i += 1) assert.equal(d.segments[i].startMs, d.segments[i - 1].endMs);
  assert.equal(d.segments[d.segments.length - 1].endMs, d.endMs);
});

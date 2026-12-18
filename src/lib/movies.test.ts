import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { resolve } from 'node:path';
import {
  buildMoviesSnapshot,
  centralLocalStamp,
  dateTabs,
  fetchMoviesSnapshot,
  formatRuntime,
  isMoviesSnapshot,
  isPastShowtime,
  moviesFaqs,
  moviesCard,
  moviesFeatureRows,
  moviesOn,
  moviesSummary,
  parseMovieDetails,
  pickDate,
  posterThumb,
  scheduleUrl,
  scheduledMovieIds,
  showtimeBadges,
  showtimeLabel,
  type MoviesSnapshot,
} from './movies.ts';

const dir = resolve('scripts/fixtures/movies');
const json = (name: string) => JSON.parse(readFileSync(resolve(dir, name), 'utf8')) as unknown;
const scheduled = json('scheduledMovies-2026-12-18.json');
const schedule = json('schedule-2026-12-18.json');
const movies = json('movies-2026-12-18.json');
const fetchedAt = '2026-12-18T21:00:00.000Z';

function snapshot(): MoviesSnapshot {
  return buildMoviesSnapshot({ scheduled, schedule, movies }, fetchedAt);
}

function movie(snap: MoviesSnapshot, title: string) {
  const found = snap.movies.find((item) => item.title === title);
  assert.ok(found, title);
  return found;
}

test('the three feed responses join into movies with details and showtimes', () => {
  const snap = snapshot();
  assert.ok(isMoviesSnapshot(snap));
  assert.deepEqual(
    snap.movies.map((item) => item.title),
    ['Avengers: Doomsday', 'Dune: Part Three', 'Elf'],
  );
  assert.deepEqual(snap.dates, ['2026-12-18', '2026-12-19', '2026-12-22']);
  const avengers = movie(snap, 'Avengers: Doomsday');
  assert.equal(avengers.rating, 'PG-13');
  assert.equal(avengers.runtimeMinutes, 151);
  assert.deepEqual(avengers.genres, ['Adventure', 'Action']);
  assert.match(avengers.poster ?? '', /^https:\/\/all\.web\.img\.acsta\.net\/img\//);
  const elf = movie(snap, 'Elf');
  assert.equal(elf.rating, 'PG');
  assert.deepEqual(Object.keys(elf.showtimes), ['2026-12-22']);
});

test('showtimes keep the feed day, sort by time, and carry ticket links', () => {
  const avengers = movie(snapshot(), 'Avengers: Doomsday');
  const today = avengers.showtimes['2026-12-18'];
  assert.equal(today.length, 17);
  assert.equal(today[0].startsAt, '2026-12-18T08:00:00');
  // The 12:15 a.m. show belongs to Friday night in the feed and stays there, last.
  assert.equal(today.at(-1)?.startsAt, '2026-12-19T00:15:00');
  assert.ok(today.every((item, index) => index === 0 || item.startsAt >= today[index - 1].startsAt));
  assert.ok(today.every((item) => item.ticketUrl?.startsWith('https://ticketing.filmalley.com/launch/ticketing/')));
  assert.equal(today[0].screen, 'Screen 5');
});

test('only useful tags become badges', () => {
  assert.deepEqual(
    showtimeBadges([
      'Showtime.Accessibility.ClosedCaption',
      'Auditorium.Comfort.ReservedSeating',
      'Format.Projection.Digital',
      'Showtime.Experience.LimitedMenu',
    ]),
    [],
  );
  assert.deepEqual(
    showtimeBadges(['Auditorium.Experience.InfinityVision', 'Auditorium.Experience.PLF', 'Internal.Data.AlmostSoldOut', 'Showtime.Experience.Premium']),
    ['Infinity Vision', 'Almost sold out'],
  );
  assert.deepEqual(showtimeBadges(['Showtime.Experience.Premium', 'Auditorium.Experience.PLF']), ['Premium']);
  assert.deepEqual(showtimeBadges(['Format.Projection.3D', 'Format.Projection.Digital']), ['3D']);
  assert.deepEqual(showtimeBadges(['Internal.Data.SoldOut']), ['Sold out']);
  assert.deepEqual(showtimeBadges('nope'), []);
  const avengers = movie(snapshot(), 'Avengers: Doomsday');
  const nine = avengers.showtimes['2026-12-18'].find((item) => item.startsAt.endsWith('09:00:00'));
  assert.deepEqual(nine?.badges, ['Infinity Vision', 'Almost sold out']);
});

test('nothing is invented when the feed leaves something out', () => {
  const details = parseMovieDetails([
    { id: '1', title: 'Has Title', runtime: null, certificate: '', genres: null, poster: 'http://insecure.example/p.jpg' },
    { id: '2', title: '   ' },
    { title: 'No id' },
  ]);
  assert.equal(details.size, 1);
  assert.deepEqual(details.get('1'), { id: '1', title: 'Has Title', rating: null, runtimeMinutes: null, genres: [], poster: null });

  // A scheduled movie with no details is dropped, not given a placeholder title.
  const snap = buildMoviesSnapshot({ scheduled, schedule, movies: [] }, fetchedAt);
  assert.equal(snap.movies.length, 0);

  // Showtimes with bad times are skipped. A missing ticket link stays null.
  const broken = buildMoviesSnapshot(
    {
      scheduled: { movieIds: { titleAsc: ['9'] } },
      schedule: { X0HQM: { schedule: { '9': { '2026-12-20': [{ startsAt: 'soon' }, { startsAt: '2026-12-20T19:00:00', data: { ticketing: [] } }] } } } },
      movies: [{ id: '9', title: 'Test Movie' }],
    },
    fetchedAt,
  );
  assert.deepEqual(broken.movies[0].showtimes['2026-12-20'], [{ startsAt: '2026-12-20T19:00:00', ticketUrl: null, badges: [], screen: null }]);
});

test('feed ids keep title order and the schedule URL repeats movieIds', () => {
  assert.deepEqual(scheduledMovieIds(scheduled), ['269068', '324508', '45156']);
  const url = scheduleUrl(['1', '2'], '2026-12-18', '2026-12-30');
  assert.ok(url.includes('theaters=%7B%22id%22%3A%22X0HQM%22%2C%22timeZone%22%3A%22America%2FChicago%22%7D'));
  assert.ok(url.includes('&movieIds=1&movieIds=2&from=2026-12-18&to=2026-12-30'));
});

test('display helpers', () => {
  assert.equal(formatRuntime(151), '2h 31m');
  assert.equal(formatRuntime(120), '2h');
  assert.equal(formatRuntime(45), '45m');
  assert.equal(formatRuntime(null), '');
  assert.equal(showtimeLabel('2026-12-18T19:30:00'), '7:30 p.m.');
  assert.equal(showtimeLabel('2026-12-19T00:15:00'), '12:15 a.m.');
  assert.equal(showtimeLabel('2026-12-18T12:00:00'), '12:00 p.m.');
  assert.equal(
    posterThumb('https://all.web.img.acsta.net/img/ff/c8/ffc84e9d6b0b162043993122009160db.jpg'),
    'https://all.web.img.acsta.net/r_300_x/img/ff/c8/ffc84e9d6b0b162043993122009160db.jpg',
  );
  assert.equal(posterThumb('https://example.com/a.jpg'), 'https://example.com/a.jpg');
  assert.equal(posterThumb(null), null);
});

test('date tabs start today in Texas and pick a sensible default', () => {
  const dates = ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
  const tabs = dateTabs(dates, '2026-12-18');
  assert.deepEqual(
    tabs.map((tab) => [tab.label, tab.sub]),
    [
      ['Today', 'Fri 18'],
      ['Tomorrow', 'Sat 19'],
      ['Sun', '20'],
    ],
  );
  assert.equal(pickDate(dates, '2026-12-18'), '2026-12-18');
  assert.equal(pickDate(dates, '2026-12-18', '2026-12-20'), '2026-12-20');
  assert.equal(pickDate(dates, '2026-12-18', '2026-12-17'), '2026-12-18');
  assert.equal(pickDate(dates, '2026-12-18', 'junk'), '2026-12-18');
  assert.equal(pickDate(['2026-12-22'], '2026-12-18'), '2026-12-22');
  assert.equal(pickDate(['2026-12-01'], '2026-12-18'), null);
  // 11:30 p.m. CST on Dec 18 is 05:30 UTC on Dec 19.
  assert.equal(centralLocalStamp(new Date('2026-12-19T05:30:00Z')), '2026-12-18T23:30');
});

test('movies with no showtimes on a day are left off that day, and past times are marked', () => {
  const snap = snapshot();
  assert.deepEqual(
    moviesOn(snap, '2026-12-18').map((item) => item.title),
    ['Avengers: Doomsday', 'Dune: Part Three'],
  );
  assert.deepEqual(
    moviesOn(snap, '2026-12-22').map((item) => item.title),
    ['Avengers: Doomsday', 'Dune: Part Three', 'Elf'],
  );
  assert.equal(isPastShowtime('2026-12-18T19:30:00', '2026-12-18T19:30'), true);
  assert.equal(isPastShowtime('2026-12-18T19:30:00', '2026-12-18T19:29'), false);
  assert.equal(isPastShowtime('2026-12-19T00:15:00', '2026-12-18T23:59'), false);
});

test('fetchMoviesSnapshot calls the three feeds and returns null when one fails', async () => {
  const seen: string[] = [];
  const ok = async (url: string) => {
    seen.push(url);
    const body = url.includes('/scheduledMovies?') ? scheduled : url.includes('/schedule?') ? schedule : movies;
    return new Response(JSON.stringify(body), { status: 200 });
  };
  const now = new Date('2026-12-18T21:00:00Z');
  const snap = await fetchMoviesSnapshot(ok, { now });
  assert.ok(snap);
  assert.equal(snap.fetchedAt, now.toISOString());
  assert.equal(snap.movies.length, 3);
  assert.equal(seen.length, 3);
  assert.ok(seen.some((url) => url.includes('/schedule?') && url.includes('from=2026-12-18&to=2026-12-31')));
  assert.ok(seen.some((url) => url.includes('/movies?ids=269068&ids=324508&ids=45156')));

  const failing = async (url: string) =>
    url.includes('/movies?') ? new Response('nope', { status: 500 }) : ok(url);
  assert.equal(await fetchMoviesSnapshot(failing, { now }), null);
  const throwing = async () => {
    throw new Error('offline');
  };
  assert.equal(await fetchMoviesSnapshot(throwing, { now }), null);
});

test('summary and FAQ answers name no titles or times', () => {
  const titles = ['Avengers', 'Dune', 'Elf'];
  const text = [moviesSummary(), ...moviesFaqs().map((faq) => faq.a)].join(' ');
  for (const title of titles) assert.ok(!text.includes(title), title);
  assert.ok(!/\d{1,2}:\d{2}/.test(text));
  assert.ok(text.includes('1600 Chestnut Street'));
});

test('homepage movies card counts today and shows the next time, or a plain link', () => {
  const snap = snapshot();
  // 8:00 a.m. CST: the 8:00 show has started, so 8:15 is next.
  assert.deepEqual(moviesCard(snap, new Date('2026-12-18T14:00:00Z')), {
    value: '2 playing',
    label: 'At the movies',
    detail: 'Next 8:15 a.m.',
    title: 'Movie times at Film Alley Bastrop: 2 movies today, next at 8:15 a.m.',
  });
  // 11:30 p.m.: only the after-midnight show on the feed day is left.
  assert.equal(moviesCard(snap, new Date('2026-12-19T05:30:00Z')).detail, 'Next 12:15 a.m.');
  const plain = { value: 'Showtimes', label: 'At the movies', detail: 'Film Alley · Bastrop', title: 'Movie times at Film Alley Bastrop' };
  // Dec. 20 has no showtimes, though later days do.
  assert.deepEqual(moviesCard(snap, new Date('2026-12-20T18:00:00Z')), plain);
  assert.deepEqual(moviesCard(null), plain);
});

test('homepage carousel movies rows list upcoming times today, else the next day, never invented', () => {
  const snap = snapshot();
  // 5:00 p.m. CST: soonest upcoming first, next three times each.
  assert.deepEqual(moviesFeatureRows(snap, new Date('2026-12-18T23:00:00Z')), [
    { title: 'Avengers: Doomsday', sub: '6:02 p.m., 6:15 p.m., 6:30 p.m. · Film Alley' },
    { title: 'Dune: Part Three', sub: '6:45 p.m., 7:25 p.m., 10:30 p.m. · Film Alley' },
  ]);
  // 11:30 p.m.: a movie with times left comes before one that is done for the day.
  assert.deepEqual(moviesFeatureRows(snap, new Date('2026-12-19T05:30:00Z')), [
    { title: 'Avengers: Doomsday', sub: '12:15 a.m. · Film Alley' },
    { title: 'Dune: Part Three', sub: 'Earlier today · Film Alley' },
  ]);
});

test('homepage carousel movies rows fall back to the next day, then to nothing', () => {
  const snap = snapshot();
  // Dec. 20 has no showtimes; Dec. 22 is next.
  assert.deepEqual(moviesFeatureRows(snap, new Date('2026-12-20T18:00:00Z')), [
    { title: 'Avengers: Doomsday', sub: 'Tue 22 · 8:45 a.m., 9:15 a.m. · Film Alley' },
    { title: 'Dune: Part Three', sub: 'Tue 22 · 9:00 a.m., 9:35 a.m. · Film Alley' },
    { title: 'Elf', sub: 'Tue 22 · 6:30 p.m. · Film Alley' },
  ]);
  assert.deepEqual(moviesFeatureRows(snap, new Date('2026-12-23T18:00:00Z')), []);
  assert.deepEqual(moviesFeatureRows(null), []);
});

/**
 * Movie showtimes at Film Alley Bastrop, the only movie theater in Bastrop
 * County. Every title, rating, runtime, poster, showtime, and ticket link
 * comes from the theater's own public showtime feed (the Boxoffice/Webedia
 * API behind filmalley.com). Nothing here invents a value: a missing field
 * stays null and the page leaves it out.
 *
 * This file has no Astro or Cloudflare imports, so node:test, the worker
 * cron, the API route, the page, and the browser can all use it.
 */

export const FILM_ALLEY_THEATER_ID = 'X0HQM';
export const FILM_ALLEY_TIME_ZONE = 'America/Chicago';
export const FILM_ALLEY_API = 'https://www.filmalley.com/api/gatsby-source-boxofficeapi';
export const FILM_ALLEY_SHOWTIMES = 'https://www.filmalley.com/showtimes/';
export const FILM_ALLEY_THEATER_PAGE = 'https://www.filmalley.com/our-locations/x0hqm-film-alley-bastrop/';
export const FANDANGO_NEARBY = 'https://www.fandango.com/bastrop_tx_movietimes';

export const THEATER = {
  name: 'Film Alley Bastrop',
  street: '1600 Chestnut Street',
  city: 'Bastrop',
  region: 'TX',
  postalCode: '78602',
  phone: '(512) 321-0123',
  phoneHref: 'tel:+15123210123',
  amenities: ['Dolby Atmos', 'Infinity Vision', 'Bowling', 'Arcade', 'Dining'],
} as const;

export const THEATER_ADDRESS = `${THEATER.street}, ${THEATER.city}, ${THEATER.region} ${THEATER.postalCode}`;
export const THEATER_DIRECTIONS = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
  `${THEATER.name}, ${THEATER_ADDRESS}`,
)}`;

export const MOVIES_KV_KEY = 'movies:latest';
/** How far ahead to ask for showtimes. The feed usually has about two weeks. */
export const MAX_DAYS_AHEAD = 21;

export type Showtime = {
  /** Local theater time, "2026-12-18T19:30:00". */
  startsAt: string;
  ticketUrl: string | null;
  badges: string[];
  screen: string | null;
};

export type Movie = {
  id: string;
  title: string;
  rating: string | null;
  runtimeMinutes: number | null;
  genres: string[];
  poster: string | null;
  /** Showtimes keyed by the feed's day (YYYY-MM-DD), each list sorted by time. */
  showtimes: Record<string, Showtime[]>;
};

export type MoviesSnapshot = {
  theaterId: string;
  fetchedAt: string;
  /** Every day with at least one showtime, sorted. */
  dates: string[];
  movies: Movie[];
};

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return trimmed || null;
}

function httpsUrl(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

// ---------- Feed URLs ----------

export function scheduledMoviesUrl(theaterId = FILM_ALLEY_THEATER_ID) {
  return `${FILM_ALLEY_API}/scheduledMovies?theaterId=${encodeURIComponent(theaterId)}`;
}

/** movieIds must repeat. A comma list returns an empty schedule. */
export function scheduleUrl(movieIds: string[], from: string, to: string, theaterId = FILM_ALLEY_THEATER_ID) {
  const theaters = encodeURIComponent(JSON.stringify({ id: theaterId, timeZone: FILM_ALLEY_TIME_ZONE }));
  const ids = movieIds.map((id) => `movieIds=${encodeURIComponent(id)}`).join('&');
  return `${FILM_ALLEY_API}/schedule?theaters=${theaters}&${ids}&from=${from}&to=${to}`;
}

export function movieDetailsUrl(movieIds: string[]) {
  return `${FILM_ALLEY_API}/movies?${movieIds.map((id) => `ids=${encodeURIComponent(id)}`).join('&')}`;
}

// ---------- Normalization ----------

/** Movie ids in title order, plus any scheduled id the order list missed. */
export function scheduledMovieIds(scheduled: unknown): string[] {
  if (!isRecord(scheduled)) return [];
  const ids: string[] = [];
  const add = (value: unknown) => {
    const id = typeof value === 'number' ? String(value) : text(value);
    if (id && !ids.includes(id)) ids.push(id);
  };
  const order = isRecord(scheduled.movieIds) ? scheduled.movieIds.titleAsc : null;
  if (Array.isArray(order)) order.forEach(add);
  if (isRecord(scheduled.scheduledDays)) Object.keys(scheduled.scheduledDays).forEach(add);
  return ids;
}

/** Every scheduled day in the feed, sorted. */
export function scheduledDays(scheduled: unknown): string[] {
  if (!isRecord(scheduled) || !isRecord(scheduled.scheduledDays)) return [];
  const days = new Set<string>();
  for (const list of Object.values(scheduled.scheduledDays)) {
    if (!Array.isArray(list)) continue;
    for (const day of list) if (typeof day === 'string' && DATE_KEY.test(day)) days.add(day);
  }
  return [...days].sort();
}

const BADGE_RULES: { test: RegExp; label: string }[] = [
  { test: /infinityvision/i, label: 'Infinity Vision' },
  { test: /\bimax\b|\.imax/i, label: 'IMAX' },
  { test: /(^|\.)(3d|realD)/i, label: '3D' },
  { test: /d-?box|dbox/i, label: 'D-BOX' },
  { test: /atmos/i, label: 'Dolby Atmos' },
  { test: /\.spx\b|\.spx$/i, label: 'SPX' },
  { test: /\.plf$|premiumlarge/i, label: 'Premium' },
  { test: /experience\.premium$/i, label: 'Premium' },
  { test: /opencaption/i, label: 'Open caption' },
  { test: /spanish/i, label: 'Spanish' },
  { test: /subtitle/i, label: 'Subtitled' },
  { test: /sensory|autism/i, label: 'Sensory friendly' },
  { test: /\.soldout$/i, label: 'Sold out' },
  { test: /almostsoldout/i, label: 'Almost sold out' },
];

/**
 * Short badges for the tags worth a glance. Closed captions, reserved
 * seating, digital projection, limited menu, and internal flags appear on
 * nearly every showtime, so they stay off. Infinity Vision is the theater's
 * premium screen, so a separate "Premium" badge beside it is dropped.
 */
export function showtimeBadges(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const labels: string[] = [];
  for (const tag of tags) {
    if (typeof tag !== 'string') continue;
    const rule = BADGE_RULES.find((item) => item.test.test(tag));
    if (rule && !labels.includes(rule.label)) labels.push(rule.label);
  }
  const out = labels.includes('Infinity Vision') ? labels.filter((label) => label !== 'Premium') : labels;
  const order = BADGE_RULES.map((rule) => rule.label);
  return out.sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

function ticketUrlOf(showtime: Record<string, unknown>): string | null {
  const data = isRecord(showtime.data) ? showtime.data : null;
  const ticketing = data && Array.isArray(data.ticketing) ? data.ticketing : [];
  for (const entry of ticketing) {
    if (!isRecord(entry) || !Array.isArray(entry.urls)) continue;
    for (const url of entry.urls) {
      const safe = httpsUrl(url);
      if (safe) return safe;
    }
  }
  return null;
}

export function normalizeShowtime(value: unknown): Showtime | null {
  if (!isRecord(value)) return null;
  const startsAt = text(value.startsAt);
  if (!startsAt || !LOCAL_TIME.test(startsAt)) return null;
  const screen = isRecord(value.screen) ? text(value.screen.name) : null;
  return {
    startsAt: startsAt.length === 16 ? `${startsAt}:00` : startsAt,
    ticketUrl: ticketUrlOf(value),
    badges: showtimeBadges(value.tags),
    screen,
  };
}

/** The theater's schedule, keyed by movie id, then by the feed's own day. */
export function parseSchedule(schedule: unknown, theaterId = FILM_ALLEY_THEATER_ID): Map<string, Record<string, Showtime[]>> {
  const out = new Map<string, Record<string, Showtime[]>>();
  const theater = isRecord(schedule) ? schedule[theaterId] : null;
  const byMovie = isRecord(theater) && isRecord(theater.schedule) ? theater.schedule : null;
  if (!byMovie) return out;
  for (const [movieId, days] of Object.entries(byMovie)) {
    if (!isRecord(days)) continue;
    const kept: Record<string, Showtime[]> = {};
    for (const [day, list] of Object.entries(days)) {
      if (!DATE_KEY.test(day) || !Array.isArray(list)) continue;
      const seen = new Set<string>();
      const times: Showtime[] = [];
      for (const item of list) {
        const showtime = normalizeShowtime(item);
        if (!showtime) continue;
        const key = `${showtime.startsAt}|${showtime.ticketUrl ?? ''}|${showtime.screen ?? ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        times.push(showtime);
      }
      if (!times.length) continue;
      times.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
      kept[day] = times;
    }
    if (Object.keys(kept).length) out.set(movieId, kept);
  }
  return out;
}

function genresOf(value: unknown): string[] {
  const parts: string[] = [];
  const add = (item: unknown) => {
    const name = isRecord(item) ? text(item.name) : text(item);
    if (!name) return;
    for (const piece of name.split(',')) {
      const clean = piece.trim();
      if (!clean) continue;
      const label = clean.charAt(0).toUpperCase() + clean.slice(1);
      if (!parts.includes(label)) parts.push(label);
    }
  };
  if (Array.isArray(value)) value.forEach(add);
  else add(value);
  return parts;
}

/** The feed gives runtime in seconds (9060 = 151 minutes). */
export function runtimeMinutes(value: unknown): number | null {
  const seconds = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const minutes = Math.round(seconds / 60);
  return minutes > 0 && minutes < 600 ? minutes : null;
}

export type MovieDetails = Omit<Movie, 'showtimes'>;

export function parseMovieDetails(movies: unknown): Map<string, MovieDetails> {
  const out = new Map<string, MovieDetails>();
  const list = Array.isArray(movies) ? movies : isRecord(movies) && Array.isArray(movies.movies) ? movies.movies : [];
  for (const item of list) {
    if (!isRecord(item)) continue;
    const id = typeof item.id === 'number' ? String(item.id) : text(item.id);
    const title = text(item.title);
    if (!id || !title) continue;
    out.set(id, {
      id,
      title,
      rating: text(item.certificate),
      runtimeMinutes: runtimeMinutes(item.runtime),
      genres: genresOf(item.genres),
      poster: httpsUrl(item.poster),
    });
  }
  return out;
}

export type MovieSources = {
  scheduled: unknown;
  schedule: unknown;
  movies: unknown;
};

/**
 * Joins the three feed responses. A movie needs a title from the details
 * feed and at least one showtime from the schedule feed, or it is left out.
 */
export function buildMoviesSnapshot(sources: MovieSources, fetchedAt: string, theaterId = FILM_ALLEY_THEATER_ID): MoviesSnapshot {
  const order = scheduledMovieIds(sources.scheduled);
  const schedule = parseSchedule(sources.schedule, theaterId);
  const details = parseMovieDetails(sources.movies);
  const ids = [...order, ...[...schedule.keys()].filter((id) => !order.includes(id))];
  const movies: Movie[] = [];
  const dates = new Set<string>();
  for (const id of ids) {
    const info = details.get(id);
    const showtimes = schedule.get(id);
    if (!info || !showtimes) continue;
    Object.keys(showtimes).forEach((day) => dates.add(day));
    movies.push({ ...info, showtimes });
  }
  return { theaterId, fetchedAt, dates: [...dates].sort(), movies };
}

export function isMoviesSnapshot(value: unknown): value is MoviesSnapshot {
  if (!isRecord(value)) return false;
  if (typeof value.fetchedAt !== 'string' || !Number.isFinite(Date.parse(value.fetchedAt))) return false;
  if (!Array.isArray(value.dates) || !Array.isArray(value.movies)) return false;
  return value.movies.every(
    (movie) => isRecord(movie) && typeof movie.id === 'string' && typeof movie.title === 'string' && isRecord(movie.showtimes),
  );
}

export function hasShowtimes(snapshot: MoviesSnapshot | null | undefined): snapshot is MoviesSnapshot {
  return Boolean(snapshot && snapshot.movies.length && snapshot.dates.length);
}

// ---------- Fetch ----------

async function fetchJson(fetchImpl: FetchLike, url: string, timeoutMs: number): Promise<unknown> {
  try {
    const response = await fetchImpl(url, {
      headers: {
        accept: 'application/json',
        'user-agent': 'Mozilla/5.0 (compatible; Bastropia/movies; +https://bastropia.com/movies)',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

/** Fetches the feed. Returns null when it gave back nothing usable. Never throws. */
export async function fetchMoviesSnapshot(
  fetchImpl: FetchLike = fetch,
  options: { timeoutMs?: number; now?: Date } = {},
): Promise<MoviesSnapshot | null> {
  const timeoutMs = options.timeoutMs ?? 10_000;
  const now = options.now ?? new Date();
  const today = centralDateKey(now);
  const scheduled = await fetchJson(fetchImpl, scheduledMoviesUrl(), timeoutMs);
  const ids = scheduledMovieIds(scheduled);
  if (!ids.length) return null;
  const limit = addDays(today, MAX_DAYS_AHEAD);
  const days = scheduledDays(scheduled).filter((day) => day >= today && day <= limit);
  // The feed's `to` is exclusive: to=Dec 30 stops after Dec 29.
  const to = addDays(days.length ? days[days.length - 1] : addDays(today, 14), 1);
  const [schedule, movies] = await Promise.all([
    fetchJson(fetchImpl, scheduleUrl(ids, today, to), timeoutMs),
    fetchJson(fetchImpl, movieDetailsUrl(ids), timeoutMs),
  ]);
  if (!schedule || !movies) return null;
  const snapshot = buildMoviesSnapshot({ scheduled, schedule, movies }, now.toISOString());
  return hasShowtimes(snapshot) ? snapshot : null;
}

// ---------- Display helpers (shared by the page, the API, and the browser) ----------

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];

export function addDays(key: string, days: number) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function centralParts(now: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: FILM_ALLEY_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

/** Today's date at the theater, YYYY-MM-DD. */
export function centralDateKey(now: Date) {
  return centralParts(now).date;
}

/** Wall-clock time at the theater, "2026-12-18T19:05", to compare with startsAt. */
export function centralLocalStamp(now: Date) {
  const { date, time } = centralParts(now);
  return `${date}T${time}`;
}

/** A showtime has started once theater wall-clock time reaches it. */
export function isPastShowtime(startsAt: string, localNow: string) {
  return startsAt.slice(0, 16) <= localNow;
}

/** "2h 31m", "1h", "45m". */
export function formatRuntime(minutes: number | null | undefined) {
  if (!minutes || minutes <= 0) return '';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

/** "7:30 p.m.", "12:15 a.m." */
export function showtimeLabel(startsAt: string) {
  const match = /T(\d{2}):(\d{2})/.exec(startsAt);
  if (!match) return '';
  const hour = Number(match[1]);
  const minute = match[2];
  const suffix = hour < 12 ? 'a.m.' : 'p.m.';
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}:${minute} ${suffix}`;
}

function weekdayOf(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}

/** "Fri 18" */
export function shortDayLabel(key: string) {
  return `${SHORT_DAYS[weekdayOf(key)]} ${Number(key.slice(8, 10))}`;
}

/** "Friday, Dec. 18" */
export function longDayLabel(key: string) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return `${days[weekdayOf(key)]}, ${MONTHS[Number(key.slice(5, 7)) - 1]} ${Number(key.slice(8, 10))}`;
}

export type DateTab = { key: string; label: string; sub: string; long: string };

/** Today, Tomorrow, then "Sun 20" for each later day the feed has. Past days drop off. */
export function dateTabs(dates: string[], today: string): DateTab[] {
  const tomorrow = addDays(today, 1);
  return dates
    .filter((key) => key >= today)
    .map((key) => {
      const short = shortDayLabel(key);
      if (key === today) return { key, label: 'Today', sub: short, long: longDayLabel(key) };
      if (key === tomorrow) return { key, label: 'Tomorrow', sub: short, long: longDayLabel(key) };
      const [weekday, day] = short.split(' ');
      return { key, label: weekday, sub: day, long: longDayLabel(key) };
    });
}

/** ?date= when the feed has it, else today, else the first day left. */
export function pickDate(dates: string[], today: string, requested?: string | null) {
  const open = dates.filter((key) => key >= today);
  if (requested && DATE_KEY.test(requested) && open.includes(requested)) return requested;
  if (open.includes(today)) return today;
  return open[0] ?? null;
}

export function moviesOn(snapshot: MoviesSnapshot, date: string) {
  return snapshot.movies.filter((movie) => (movie.showtimes[date]?.length ?? 0) > 0);
}

/** A smaller copy of an acsta.net poster (300 px wide, same shape). Other hosts pass through. */
export function posterThumb(url: string | null | undefined) {
  if (!url) return null;
  const match = /^https:\/\/([a-z0-9.-]+\.acsta\.net)\/(img\/.+)$/i.exec(url);
  return match ? `https://${match[1]}/r_300_x/${match[2]}` : url;
}

/** "2:17 p.m." in Texas. */
export function updatedLabel(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  const stamp = centralLocalStamp(date);
  const today = centralDateKey(new Date());
  const time = showtimeLabel(stamp);
  return stamp.slice(0, 10) === today ? time : `${longDayLabel(stamp.slice(0, 10))}, ${time}`;
}

/** Plain, stable summary. No titles or times, which change every week. */
export function moviesSummary() {
  return `Film Alley Bastrop, at ${THEATER_ADDRESS}, is the only movie theater in Bastrop County. This page lists its showtimes for today and the coming days straight from the theater's own online schedule, and each time links to Film Alley's ticket page. For theaters outside the county, Fandango lists more options nearby.`;
}

export function moviesFaqs(): { q: string; a: string }[] {
  return [
    {
      q: 'Where is the movie theater in Bastrop?',
      a: `Film Alley Bastrop is at ${THEATER_ADDRESS}. Its phone number is ${THEATER.phone}.`,
    },
    {
      q: 'Is Film Alley the only movie theater in Bastrop County?',
      a: "Fandango's theater lists for Bastrop, Elgin, and Smithville show Film Alley Bastrop as the only movie theater in Bastrop County. Fandango also lists theaters in Austin and other nearby towns.",
    },
    {
      q: 'Where do these showtimes come from?',
      a: "Bastropia reads them from Film Alley's own online schedule and refreshes them through the day. Tickets are sold on Film Alley's site.",
    },
  ];
}

export type MoviesCard = { value: string; label: string; detail: string; title: string };

const MOVIES_CARD_FALLBACK = 'Film Alley · Bastrop';
const MOVIES_CARD_TITLE = 'Movie times at Film Alley Bastrop';

/**
 * The homepage "At the movies" card, from the stored copy only. Counts and
 * times come straight from the snapshot; with nothing usable it shows a plain link.
 */
export function moviesCard(snapshot: MoviesSnapshot | null | undefined, now = new Date()): MoviesCard {
  const fallback = { value: 'Showtimes', label: 'At the movies', detail: MOVIES_CARD_FALLBACK, title: MOVIES_CARD_TITLE };
  if (!snapshot) return fallback;
  const today = centralDateKey(now);
  const playing = moviesOn(snapshot, today);
  if (!playing.length) return fallback;
  const localNow = centralLocalStamp(now);
  const next = playing
    .flatMap((movie) => movie.showtimes[today] ?? [])
    .map((showtime) => showtime.startsAt)
    .filter((startsAt) => LOCAL_TIME.test(startsAt) && !isPastShowtime(startsAt, localNow))
    .sort()[0];
  const nextLabel = next ? showtimeLabel(next) : '';
  return {
    value: `${playing.length} playing`,
    label: 'At the movies',
    detail: nextLabel ? `Next ${nextLabel}` : MOVIES_CARD_FALLBACK,
    title: nextLabel
      ? `${MOVIES_CARD_TITLE}: ${playing.length} ${playing.length === 1 ? 'movie' : 'movies'} today, next at ${nextLabel}`
      : MOVIES_CARD_TITLE,
  };
}

export type MoviesFeatureRow = { title: string; sub: string };

/**
 * Rows for the homepage carousel "Movies" card, from the stored copy only.
 * Today first: movies with showtimes still ahead, soonest first, each with
 * its next three times. When nothing is left today, the next day the feed
 * has, labeled with that day. Titles and times come straight from the
 * snapshot; with nothing usable it returns no rows.
 */
export function moviesFeatureRows(snapshot: MoviesSnapshot | null | undefined, now = new Date(), limit = 3): MoviesFeatureRow[] {
  if (!snapshot) return [];
  const today = centralDateKey(now);
  const localNow = centralLocalStamp(now);
  const timesOn = (movie: Movie, day: string) =>
    (movie.showtimes[day] ?? []).map((showtime) => showtime.startsAt).filter((startsAt) => LOCAL_TIME.test(startsAt)).sort();
  const labels = (times: string[], count: number) => times.slice(0, count).map(showtimeLabel).join(', ');

  const playing = moviesOn(snapshot, today);
  const ahead = playing
    .map((movie) => ({ movie, times: timesOn(movie, today).filter((startsAt) => !isPastShowtime(startsAt, localNow)) }))
    .filter((row) => row.times.length)
    .sort((a, b) => a.times[0].localeCompare(b.times[0]));
  if (ahead.length) {
    const rows = ahead.map(({ movie, times }) => ({ title: movie.title, sub: `${labels(times, 3)} · Film Alley` }));
    const done = playing.filter((movie) => !ahead.some((row) => row.movie === movie));
    for (const movie of done) rows.push({ title: movie.title, sub: 'Earlier today · Film Alley' });
    return rows.slice(0, limit);
  }

  const nextDay = snapshot.dates.find((day) => day > today && moviesOn(snapshot, day).length);
  if (nextDay) {
    return moviesOn(snapshot, nextDay)
      .map((movie) => ({ movie, times: timesOn(movie, nextDay) }))
      .filter((row) => row.times.length)
      .sort((a, b) => a.times[0].localeCompare(b.times[0]))
      .slice(0, limit)
      .map(({ movie, times }) => ({ title: movie.title, sub: `${shortDayLabel(nextDay)} · ${labels(times, 2)} · Film Alley` }));
  }

  return playing.slice(0, limit).map((movie) => ({ title: movie.title, sub: 'Earlier today · Film Alley' }));
}

/**
 * Bastropia TV 24-hour grid. Pure and deterministic: no Astro, Cloudflare or
 * browser imports. The same inputs give the same day on the server and in
 * every viewer's browser.
 *
 * Inputs: src/data/tv-schedule.json (the grid), the rights-vetted R2 catalog
 * (src/data/tv-catalog.json, slimmed with slimCatalog) and a pool of current
 * Bastropia videos (YouTube plus site-hosted MP4s) that stands in for the
 * "latest Daily", story, Week Ahead and conditions placeholders.
 *
 * A broadcast day runs 6:00 AM Central to 6:00 AM Central the next morning,
 * so Late Night belongs to the evening it started on. A day is a gap-free list
 * of programs, and each program is a gap-free list of segments (a video or a
 * bumper slate). Programs are never cut: breaks absorb timing differences.
 */
import { BUMPER_MAX_SECONDS, BUMPER_MIN_SECONDS, DEFAULT_BUMPERS, buildSlots, scheduleAt, type BumperKind, type BumperSpec } from './tvSchedule.ts';

export const TV_TIMEZONE = 'America/Chicago';
export const DAY_START_HOUR = 6;
const STATION_ID_SECONDS = 8;
const MIN_BREAK_SECONDS = 30;
const MAX_LOOP = 400;

export type DaypartId = 'morning-news' | 'daytime-classics' | 'evening-primetime' | 'late-night';

// ---------------------------------------------------------------- input shapes

export type ScheduleSlot = {
  start: string;
  itemId: string;
  label: string;
  durationMinutes: number;
  breakAfter?: string[];
  rotation?: string[];
  sundayOverride?: { itemId: string; label: string };
};
export type ScheduleDaypart = {
  id: string;
  label: string;
  start: string;
  end: string;
  format: string;
  rotation?: string[];
  slots?: ScheduleSlot[];
  weekendSlots?: ScheduleSlot[];
};
export type TvScheduleFile = {
  timezone: string;
  dayparts: ScheduleDaypart[];
  weeklyMovieNights: Record<string, { theme: string; rotation: string[] } | string>;
};

export type GridEpisode = { id: string; title: string; durationSeconds: number; r2Key: string; poster?: string };
export type GridItem = {
  id: string;
  kind: string;
  show: string;
  title: string;
  durationSeconds: number;
  promoAllowed: boolean;
  r2Key?: string;
  poster?: string;
  episodes?: GridEpisode[];
};
export type GridCatalog = { mediaBaseUrl: string; items: GridItem[] };

/** Trims the full rights catalog down to what playout needs (keeps the page payload small). */
export function slimCatalog(raw: {
  mediaBaseUrl: string;
  items: {
    id: string;
    kind: string;
    show: string;
    title: string;
    durationSeconds: number;
    promoAllowed?: boolean;
    r2Key?: string;
    poster?: string;
    episodes?: { id: string; episode: string; durationSeconds: number; r2Key: string; poster?: string }[];
  }[];
}): GridCatalog {
  return {
    mediaBaseUrl: raw.mediaBaseUrl,
    items: raw.items.map((i) => ({
      id: i.id,
      kind: i.kind,
      show: i.show,
      title: i.title,
      durationSeconds: i.durationSeconds,
      promoAllowed: i.promoAllowed !== false,
      ...(i.r2Key ? { r2Key: i.r2Key } : {}),
      ...(i.poster ? { poster: i.poster } : {}),
      ...(i.episodes?.length
        ? { episodes: i.episodes.map((e) => ({ id: e.id, title: e.episode, durationSeconds: e.durationSeconds, r2Key: e.r2Key, ...(e.poster ? { poster: e.poster } : {}) })) }
        : {}),
    })),
  };
}

/** A playable video. `r2` videos come from the media bucket and may 404; the rest are Bastropia's own. */
export type GridVideo = {
  source: 'youtube' | 'mp4';
  videoId: string;
  title: string;
  durationSeconds: number;
  short?: boolean;
  src?: string;
  poster?: string;
  href?: string;
  r2?: boolean;
  /** Publish stamp, used to keep /tv news on the current Chicago day. */
  published?: string;
  /** Came from a published Bastropia story. */
  story?: boolean;
  /** Portrait / Shorts framing, even when `short` is unset. */
  vertical?: boolean;
};

export type LocalPool = {
  /** Newest full edition. */
  daily: GridVideo | null;
  dailyShort: GridVideo | null;
  stories: GridVideo[];
  weekAhead: GridVideo | null;
  conditions: GridVideo | null;
  shorts: GridVideo[];
};

const hasWord = (v: GridVideo, re: RegExp) => re.test(v.title);

/** Maps the newest-first Bastropia video list onto the local placeholders. */
export function resolveLocalPool(videos: GridVideo[]): LocalPool {
  const usable = videos.filter((v) => !v.r2);
  const fulls = usable.filter((v) => !v.short);
  const shorts = usable.filter((v) => v.short);
  const daily = fulls.find((v) => /bastropia daily/i.test(v.title)) ?? fulls[0] ?? usable[0] ?? null;
  const dailyShort = shorts.find((v) => /bastropia daily/i.test(v.title)) ?? null;
  const weekAhead = fulls.find((v) => hasWord(v, /week ahead/i)) ?? shorts.find((v) => hasWord(v, /week ahead/i)) ?? null;
  const conditions = usable.find((v) => hasWord(v, /conditions/i)) ?? null;
  // Story videos include vertical Shorts. Older code kept only landscape fulls, so portrait story clips never aired.
  const stories = usable
    .filter((v) => {
      if (v === daily || v === dailyShort || v === weekAhead || v === conditions) return false;
      if (v.story) return true;
      if (/bastropia daily/i.test(v.title) || /week ahead/i.test(v.title) || /conditions/i.test(v.title)) return false;
      return true;
    })
    .slice(0, 12);
  return {
    daily,
    dailyShort,
    stories: stories.length ? stories : daily ? [daily] : [],
    weekAhead: weekAhead ?? stories[0] ?? daily,
    conditions,
    shorts,
  };
}

// ---------------------------------------------------------------- Central Time

const partsFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: TV_TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  weekday: 'short',
});
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WEEKDAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

export type CentralParts = { year: number; month: number; day: number; hour: number; minute: number; second: number; weekday: number; dateKey: string };

/** Central wall clock and weekday (0 = Sunday) for an epoch, correct across DST. */
export function centralParts(ms: number): CentralParts {
  const out: Record<string, string> = {};
  for (const p of partsFormat.formatToParts(new Date(ms))) out[p.type] = p.value;
  const year = Number(out.year);
  const month = Number(out.month);
  const day = Number(out.day);
  return {
    year,
    month,
    day,
    hour: Number(out.hour) % 24,
    minute: Number(out.minute),
    second: Number(out.second),
    weekday: WEEKDAYS.indexOf(String(out.weekday).slice(0, 3).toLowerCase()),
    dateKey: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  };
}

function parseKey(dateKey: string) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return { y, m, d };
}

export function addDays(dateKey: string, n: number) {
  const { y, m, d } = parseKey(dateKey);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

/** Days since 1970-01-01 for a YYYY-MM-DD key. Drives every date rotation. */
export function dayNumber(dateKey: string) {
  const { y, m, d } = parseKey(dateKey);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function weekdayOf(dateKey: string) {
  const { y, m, d } = parseKey(dateKey);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * Epoch ms for a Central wall-clock time. A repeated hour (fall back) gives
 * its first occurrence; a skipped hour (spring forward) gives the moment the
 * clock jumps to.
 */
export function centralWallToEpoch(dateKey: string, hour: number, minute = 0) {
  const { y, m, d } = parseKey(dateKey);
  const guess = Date.UTC(y, m - 1, d, hour, minute);
  const candidates = [guess + 5 * 3_600_000, guess + 6 * 3_600_000]; // CDT, CST
  const matches = candidates.filter((c) => {
    const p = centralParts(c);
    return p.dateKey === dateKey && p.hour === hour && p.minute === minute;
  });
  if (matches.length) return Math.min(...matches);
  return guess + 6 * 3_600_000; // in the gap
}

/** The broadcast date (YYYY-MM-DD) a moment belongs to: before 6 AM Central it is still yesterday's. */
export function broadcastDateKey(ms: number) {
  const p = centralParts(ms);
  return p.hour < DAY_START_HOUR ? addDays(p.dateKey, -1) : p.dateKey;
}

export function dayBounds(dateKey: string) {
  return { startMs: centralWallToEpoch(dateKey, DAY_START_HOUR), endMs: centralWallToEpoch(addDays(dateKey, 1), DAY_START_HOUR) };
}

// ---------------------------------------------------------------- output shapes

export type Segment = {
  id: string;
  startMs: number;
  endMs: number;
  durationSeconds: number;
  type: 'video' | 'bumper';
  /** Bumper slate kind (bumper segments). */
  kind?: BumperKind | 'station-id';
  video?: GridVideo;
  /** What the "Now playing" card shows. */
  title: string;
  href?: string;
};

export type Program = {
  id: string;
  daypart: DaypartId;
  startMs: number;
  endMs: number;
  title: string;
  subtitle: string;
  kind: 'news' | 'show' | 'movie' | 'mixed';
  isMovie: boolean;
  promoAllowed: boolean;
  segments: Segment[];
};

export type BroadcastDay = {
  dateKey: string;
  weekday: number;
  startMs: number;
  endMs: number;
  programs: Program[];
  segments: Segment[];
};

export type GuideGroup = { id: DaypartId; label: string; entries: Program[] };

export const DAYPART_LABELS: Record<DaypartId, string> = {
  'morning-news': 'Morning News',
  'daytime-classics': 'Daytime Classics',
  'evening-primetime': 'Evening News & Prime Time',
  'late-night': 'Late Night',
};
const DAYPART_ORDER: DaypartId[] = ['morning-news', 'daytime-classics', 'evening-primetime', 'late-night'];

// ---------------------------------------------------------------- builder

type Ctx = {
  catalog: GridCatalog;
  items: Map<string, GridItem>;
  pool: LocalPool;
  schedule: TvScheduleFile;
  dateKey: string;
  weekday: number;
  dayNum: number;
  usedMovies: Set<string>;
  showCount: Map<string, number>;
  counters: Record<string, number>;
  progId: string;
};

const bumperSecondsFor = (kind: string, ctx: Ctx) => {
  if (kind === 'station-id') return STATION_ID_SECONDS;
  const item = ctx.items.get(`bumper:${kind}`);
  const n = item ? Math.round(item.durationSeconds) : BUMPER_MIN_SECONDS;
  return Math.min(BUMPER_MAX_SECONDS, Math.max(BUMPER_MIN_SECONDS, n));
};

const BUMPER_TITLES: Record<string, string> = {
  weather: 'Local update: Weather & Burn Ban',
  events: 'Local update: Upcoming Events',
  movies: 'Local update: Movies & Lottery',
  sponsor: 'Local update: Sponsor Bastropia TV',
  'station-id': 'Bastropia TV',
};

function next(ctx: Ctx, key: string) {
  const n = ctx.counters[key] ?? 0;
  ctx.counters[key] = n + 1;
  return n;
}

function pick<T>(list: T[], n: number): T | null {
  return list.length ? list[((n % list.length) + list.length) % list.length] : null;
}

type Piece = { type: 'video'; video: GridVideo; title: string; seconds: number } | { type: 'bumper'; kind: Segment['kind']; seconds: number };

function videoPiece(video: GridVideo | null, title?: string): Piece | null {
  if (!video) return null;
  return { type: 'video', video, title: title ?? video.title, seconds: Math.max(1, Math.round(video.durationSeconds)) };
}
const bumperPiece = (kind: string, ctx: Ctx): Piece => ({ type: 'bumper', kind: kind as Segment['kind'], seconds: bumperSecondsFor(kind, ctx) });

/** Resolves a break token (daily, short, weather, ...) or a rotation entry to something airable. */
function pieceFor(token: string, ctx: Ctx): Piece | null {
  if (token.startsWith('bumper:')) return bumperPiece(token.slice(7), ctx);
  if (['weather', 'events', 'movies', 'sponsor', 'station-id'].includes(token)) return bumperPiece(token, ctx);
  if (token === 'daily' || token.startsWith('r2:shows/bastropia-daily/')) return videoPiece(ctx.pool.daily);
  if (token === 'short') {
    const n = next(ctx, 'short');
    // Alternate the vertical Daily short with a story video.
    return n % 2 === 0 ? videoPiece(ctx.pool.dailyShort ?? pick(ctx.pool.stories, n)) : videoPiece(pick(ctx.pool.stories, n) ?? ctx.pool.dailyShort);
  }
  if (token.startsWith('r2:shows/bastropia-daily-short/')) return videoPiece(ctx.pool.dailyShort ?? ctx.pool.daily);
  if (token.startsWith('r2:shows/morning-conditions/')) return videoPiece(ctx.pool.conditions);
  if (token.startsWith('r2:shows/week-ahead/')) return videoPiece(ctx.pool.weekAhead);
  if (token.startsWith('r2:shows/story-videos/')) {
    const n = next(ctx, 'story');
    return videoPiece(pick(ctx.pool.stories, n));
  }
  return null;
}

class Builder {
  segments: Segment[] = [];
  cursor: number;
  readonly ctx: Ctx;
  constructor(ctx: Ctx, start: number) {
    this.ctx = ctx;
    this.cursor = start;
  }
  add(piece: Piece, endLimit?: number) {
    const startMs = this.cursor;
    const endMs = startMs + piece.seconds * 1000;
    if (endLimit !== undefined && endMs > endLimit) return false;
    this.ctx.segCount += 1;
    const id = `${this.ctx.progId}.${this.segments.length}`;
    if (piece.type === 'video') {
      this.segments.push({ id, startMs, endMs, durationSeconds: piece.seconds, type: 'video', video: piece.video, title: piece.title, href: piece.video.href });
    } else {
      this.segments.push({ id, startMs, endMs, durationSeconds: piece.seconds, type: 'bumper', kind: piece.kind, title: BUMPER_TITLES[piece.kind ?? 'sponsor'] ?? 'Bastropia TV' });
    }
    this.cursor = endMs;
    return true;
  }
  /** Cover [cursor, end) exactly: stretch the last slate, or add one. */
  finish(end: number) {
    if (this.cursor >= end) return;
    const gap = end - this.cursor;
    const last = this.segments[this.segments.length - 1];
    if (last && last.type === 'bumper' && gap < 60_000) {
      last.endMs = end;
      last.durationSeconds = (end - last.startMs) / 1000;
    } else if (gap < 5000 && last) {
      last.endMs = end;
      last.durationSeconds = (end - last.startMs) / 1000;
    } else {
      this.add({ type: 'bumper', kind: 'sponsor', seconds: Math.max(1, Math.round(gap / 1000)) });
      const seg = this.segments[this.segments.length - 1];
      seg.endMs = end;
      seg.durationSeconds = (end - seg.startMs) / 1000;
    }
    this.cursor = end;
  }
  /** Break tokens in order, then more local content until the window is full. */
  fillBreak(end: number, tokens: string[], long: boolean) {
    for (const token of tokens) {
      const piece = pieceFor(token, this.ctx);
      if (piece) this.add(piece, end); // a break shorter than its list drops from the end
    }
    const cycle = long ? ['short', 'daily', 'weather', 'events', 'short', 'movies', 'sponsor'] : ['short', 'weather', 'events', 'movies', 'sponsor'];
    let guard = 0;
    let idx = 0;
    while (end - this.cursor >= BUMPER_MIN_SECONDS * 1000 && guard < MAX_LOOP) {
      guard += 1;
      const piece = pieceFor(cycle[idx % cycle.length], this.ctx);
      idx += 1;
      if (piece) this.add(piece, end);
      else if (idx > cycle.length * 3) break;
    }
    this.finish(end);
  }
  /** Loop a rotation list (leading each pass with its first entry) until the window is full. */
  loop(end: number, rotation: string[], extra: string[] = []) {
    let guard = 0;
    while (end - this.cursor >= BUMPER_MIN_SECONDS * 1000 && guard < MAX_LOOP) {
      guard += 1;
      let added = 0;
      for (const token of rotation) {
        const piece = pieceFor(token, this.ctx);
        if (piece && this.add(piece, end)) added += 1;
      }
      if (!added) break;
    }
    for (const token of extra) {
      const piece = pieceFor(token, this.ctx);
      if (piece) this.add(piece, end);
    }
    this.finish(end);
  }
}

function roundUp5(ms: number) {
  const step = 5 * 60_000;
  return Math.ceil(ms / step) * step;
}

function cleanTitle(label: string) {
  return label
    .replace(/^Prime-time classic:\s*/i, '')
    .replace(/\s*\((weeknights|weekends)\)\s*$/i, '')
    .replace(/\s*\(\d+ shorts?\)\s*$/i, '');
}

function newsTitle(label: string) {
  const head = label.split(':')[0].trim();
  return head.replace(/\s*\(.*$/, '');
}

function itemFor(ctx: Ctx, id: string) {
  return ctx.items.get(id) ?? null;
}

function r2Video(ctx: Ctx, key: string, title: string, durationSeconds: number): GridVideo {
  const base = ctx.catalog.mediaBaseUrl.replace(/\/$/, '');
  return { source: 'mp4', videoId: `r2:${key}`, title, durationSeconds, short: false, src: `${base}/${key}`, r2: true };
}

function episodeFor(ctx: Ctx, show: GridItem): { video: GridVideo; label: string } | null {
  const eps = show.episodes ?? [];
  if (!eps.length) return null;
  const occ = ctx.showCount.get(show.id) ?? 0;
  ctx.showCount.set(show.id, occ + 1);
  const ep = eps[(ctx.dayNum * 3 + occ) % eps.length];
  const name = show.promoAllowed ? show.title : 'Classic cartoon';
  return { video: r2Video(ctx, ep.r2Key, show.promoAllowed ? `${show.show.replace(/\s*\(.*$/, '')}: ${ep.title}` : name, ep.durationSeconds), label: ep.title };
}

function movieFor(ctx: Ctx, ids: string[], windowSec: number, tolerance: number, startIndex: number) {
  const list = ids.map((id) => itemFor(ctx, id)).filter((i): i is GridItem => Boolean(i && i.r2Key));
  if (!list.length) return null;
  const order = list.map((_, i) => list[(startIndex + i) % list.length]);
  const fresh = order.filter((m) => !ctx.usedMovies.has(m.id));
  const pool = fresh.length ? fresh : order;
  const fits = pool.find((m) => m.durationSeconds <= windowSec - MIN_BREAK_SECONDS + tolerance);
  const chosen = fits ?? [...pool].sort((a, b) => a.durationSeconds - b.durationSeconds)[0];
  ctx.usedMovies.add(chosen.id);
  return chosen;
}

type SlotWindow = { slot: ScheduleSlot; startMs: number; endMs: number };

function slotWindows(dateKey: string, dp: ScheduleDaypart, slots: ScheduleSlot[]): SlotWindow[] {
  const at = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return centralWallToEpoch(h < DAY_START_HOUR ? addDays(dateKey, 1) : dateKey, h, m);
  };
  const [eh, em] = dp.end.split(':').map(Number);
  const dpEnd = centralWallToEpoch(eh <= DAY_START_HOUR ? addDays(dateKey, 1) : dateKey, eh, em);
  return slots.map((slot, i) => ({ slot, startMs: at(slot.start), endMs: i + 1 < slots.length ? at(slots[i + 1].start) : dpEnd }));
}

/**
 * The movie night for a date (weekday theme and its rotation). Rotation
 * advances one entry per week so the same weekday does not repeat at once.
 */
export function movieNight(schedule: TvScheduleFile, dateKey: string) {
  const night = schedule.weeklyMovieNights[WEEKDAY_NAMES[weekdayOf(dateKey)]];
  if (!night || typeof night === 'string') return null;
  return night;
}

/** Builds one broadcast day (6 AM to 6 AM Central). */
export function buildBroadcastDay(schedule: TvScheduleFile, catalog: GridCatalog, pool: LocalPool, dateKey: string): BroadcastDay {
  const { startMs: dayStart, endMs: dayEnd } = dayBounds(dateKey);
  const weekday = weekdayOf(dateKey);
  const weekend = weekday === 0 || weekday === 6;
  const ctx: Ctx = {
    catalog,
    items: new Map(catalog.items.map((i) => [i.id, i])),
    pool,
    schedule,
    dateKey,
    weekday,
    dayNum: dayNumber(dateKey),
    usedMovies: new Set(),
    showCount: new Map(),
    counters: {},
    progId: '',
  };
  const programs: Program[] = [];
  let cursor = dayStart;
  let n = 0;

  const emit = (daypart: DaypartId, p: Omit<Program, 'id' | 'daypart' | 'startMs' | 'endMs' | 'segments'>, start: number, end: number, fill: (b: Builder, end: number) => void) => {
    ctx.progId = `${dateKey}#${n}`;
    n += 1;
    const b = new Builder(ctx, start);
    fill(b, end);
    const realEnd = Math.max(end, b.cursor);
    const finalEnd = realEnd > end ? roundUp5(realEnd) : end;
    if (b.cursor < finalEnd) b.finish(finalEnd);
    programs.push({ ...p, id: ctx.progId, daypart, startMs: start, endMs: finalEnd, segments: b.segments });
    cursor = finalEnd;
  };

  const playItem = (daypart: DaypartId, w: SlotWindow, start: number) => {
    const { slot } = w;
    const end = Math.max(w.endMs, start);
    const breaks = slot.breakAfter ?? [];
    const sunday = weekday === 0 && slot.sundayOverride;
    const itemId = sunday ? slot.sundayOverride!.itemId : slot.itemId;
    const windowSec = (end - start) / 1000;

    if (itemId.startsWith('movie:')) {
      const nightly = itemId === 'movie:nightly';
      const night = nightly ? movieNight(schedule, dateKey) : null;
      const ids = slot.rotation ?? night?.rotation ?? [];
      const tolerance = itemId === 'movie:late-night-2' ? 300 : 0;
      const weekIdx = nightly ? Math.floor(ctx.dayNum / 7) : ctx.dayNum + (itemId === 'movie:late-night-2' ? 2 : 0);
      const movie = movieFor(ctx, ids, windowSec, tolerance, weekIdx);
      if (movie) {
        const dur = Math.round(movie.durationSeconds);
        emit(daypart, { title: movie.title, subtitle: night?.theme ?? (itemId === 'movie:late-night' ? 'Late-Night Movie' : 'Late-Late Movie'), kind: 'movie', isMovie: true, promoAllowed: movie.promoAllowed }, start, end, (b, e) => {
          b.add({ type: 'video', video: r2Video(ctx, movie.r2Key!, movie.title, dur), title: movie.title, seconds: dur });
          b.fillBreak(Math.max(e, b.cursor), breaks, true);
        });
        return;
      }
    }

    if (itemId === 'rotation:classics') {
      const shows = (slot.rotation ?? []).filter((id) => ctx.items.has(id));
      const count = Math.max(1, Math.floor((end - start) / 1_800_000));
      for (let i = 0; i < count; i += 1) {
        const pStart = i === 0 ? start : cursor;
        const pEnd = i === count - 1 ? end : pStart + 1_800_000;
        const show = shows.length ? itemFor(ctx, shows[(ctx.dayNum + i) % shows.length]) : null;
        playShow(daypart, show, newsTitleOf(show, slot.label), pStart, pEnd, breaks);
      }
      return;
    }

    if (itemId.startsWith('r2:shows/') && ctx.items.get(itemId)?.kind === 'show') {
      const show = itemFor(ctx, itemId)!;
      playShow(daypart, show, cleanTitle(slot.label), start, end, breaks);
      return;
    }

    // Local news programs: loop the rotation (or the Daily plus its break list) to fill the window.
    const rotation = slot.rotation?.length
      ? slot.rotation
      : sunday
        ? ['r2:shows/bastropia-daily/x.mp4', 'bumper:weather', itemId, ...breaks.map((t) => (t.includes(':') ? t : `bumper:${t}`)).filter((t) => t !== 'bumper:weather')]
        : [itemId, ...breaks.map((t) => (t.includes(':') ? t : `bumper:${t}`))];
    const title = sunday ? 'Bastropia Daily & Sunday Week Ahead' : itemId.startsWith('r2:shows/bastropia-daily') ? 'Bastropia Daily' : newsTitle(slot.label);
    const subtitle = sunday ? 'Latest Daily, then the week ahead for Bastrop County' : 'Local news and updates';
    emit(daypart, { title, subtitle, kind: 'news', isMovie: false, promoAllowed: true }, start, end, (b, e) => b.loop(e, rotation));
  };

  const playShow = (daypart: DaypartId, show: GridItem | null, title: string, start: number, end: number, breaks: string[]) => {
    const promo = show ? show.promoAllowed : true;
    const shownTitle = promo ? title : newsTitle(title);
    let episodeName = '';
    emit(daypart, { title: shownTitle, subtitle: promo ? '' : 'Classic cartoons', kind: 'show', isMovie: false, promoAllowed: promo }, start, end, (b, e) => {
      if (show) {
        const pack = show.kind === 'show' && show.durationSeconds <= 900;
        let aired = 0;
        for (let i = 0; i < 6; i += 1) {
          const ep = episodeFor(ctx, show);
          if (!ep) break;
          const sec = Math.round(ep.video.durationSeconds);
          if (aired > 0 && (!pack || b.cursor + sec * 1000 > e - MIN_BREAK_SECONDS * 1000)) break;
          b.add({ type: 'video', video: ep.video, title: ep.video.title, seconds: sec });
          if (!aired) episodeName = ep.label;
          aired += 1;
          if (!pack) break;
        }
      }
      b.fillBreak(Math.max(e, b.cursor), breaks, false);
    });
    if (promo && episodeName) programs[programs.length - 1].subtitle = episodeName.replace(/\s*\(.*$/, '');
  };

  const newsTitleOf = (show: GridItem | null, fallback: string) => (show ? (show.promoAllowed ? show.show.replace(/\s*\(.*$/, '') : 'Classic cartoons') : newsTitle(fallback));

  for (const dp of schedule.dayparts) {
    const id = dp.id as DaypartId;
    if (id === 'morning-news') {
      const [sh] = dp.start.split(':').map(Number);
      const [eh] = dp.end.split(':').map(Number);
      for (let h = sh; h < eh; h += 1) {
        const s = centralWallToEpoch(dateKey, h, 0);
        const e = centralWallToEpoch(dateKey, h + 1, 0);
        emit(id, { title: 'Morning News', subtitle: 'Latest Bastropia Daily, local stories, weather and events', kind: 'news', isMovie: false, promoAllowed: true }, s, e, (b, end) => b.loop(end, dp.rotation ?? []));
      }
      continue;
    }
    const slots = (weekend && dp.weekendSlots ? dp.weekendSlots : dp.slots) ?? [];
    for (const w of slotWindows(dateKey, dp, slots)) {
      const nominalStart = w.startMs;
      // A late finish (only a movie given extra room) pushes the next start to the next 5 minutes.
      const start = cursor > nominalStart ? cursor : nominalStart;
      playItem(id, w, start);
    }
  }
  // Safety: the last program always ends on the day boundary.
  const last = programs[programs.length - 1];
  if (last && last.endMs !== dayEnd) {
    const seg = last.segments[last.segments.length - 1];
    if (last.endMs < dayEnd && seg) {
      seg.endMs = dayEnd;
      seg.durationSeconds = (dayEnd - seg.startMs) / 1000;
    }
    last.endMs = Math.max(last.endMs, dayEnd);
  }
  return { dateKey, weekday, startMs: dayStart, endMs: dayEnd, programs, segments: programs.flatMap((p) => p.segments) };
}

// ---------------------------------------------------------------- queries

export type Playing = {
  seg: Segment;
  program: Program | null;
  startsAtMs: number;
  endsAtMs: number;
  offsetMs: number;
  offsetSeconds: number;
  remainingMs: number;
  remainingSeconds: number;
  /** True when this is substitute programming for a segment that could not play. */
  fallback?: boolean;
};

function playing(seg: Segment, program: Program | null, ms: number, extra: Partial<Playing> = {}): Playing {
  return {
    seg,
    program,
    startsAtMs: seg.startMs,
    endsAtMs: seg.endMs,
    offsetMs: ms - seg.startMs,
    offsetSeconds: (ms - seg.startMs) / 1000,
    remainingMs: seg.endMs - ms,
    remainingSeconds: (seg.endMs - ms) / 1000,
    ...extra,
  };
}

/** The segment on air at ms within one day, or null outside it. */
export function playingAt(day: BroadcastDay, ms: number): Playing | null {
  if (!Number.isFinite(ms) || ms < day.startMs || ms >= day.endMs) return null;
  let lo = 0;
  let hi = day.segments.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = day.segments[mid];
    if (ms < s.startMs) hi = mid - 1;
    else if (ms >= s.endMs) lo = mid + 1;
    else {
      const program = day.programs.find((p) => ms >= p.startMs && ms < p.endMs) ?? null;
      return playing(s, program, ms);
    }
  }
  return null;
}

export function guideForDay(day: BroadcastDay): GuideGroup[] {
  return DAYPART_ORDER.map((id) => ({ id, label: DAYPART_LABELS[id], entries: day.programs.filter((p) => p.daypart === id) }));
}

export type Grid = {
  dayFor(dateKey: string): BroadcastDay;
  at(ms: number): { day: BroadcastDay; now: Playing } | null;
  /** The next segments after ms, crossing into the next broadcast day when needed. */
  after(ms: number, count: number): Segment[];
  nextProgram(ms: number): Program | null;
};

export function createGrid(schedule: TvScheduleFile, catalog: GridCatalog, pool: LocalPool): Grid {
  const cache = new Map<string, BroadcastDay>();
  const dayFor = (dateKey: string) => {
    let day = cache.get(dateKey);
    if (!day) {
      day = buildBroadcastDay(schedule, catalog, pool, dateKey);
      cache.set(dateKey, day);
      if (cache.size > 6) cache.delete(cache.keys().next().value as string);
    }
    return day;
  };
  const at = (ms: number) => {
    if (!Number.isFinite(ms)) return null;
    const day = dayFor(broadcastDateKey(ms));
    const now = playingAt(day, ms);
    return now ? { day, now } : null;
  };
  const after = (ms: number, count: number) => {
    const cur = at(ms);
    if (!cur) return [];
    const out: Segment[] = [];
    let probe = cur.now.endsAtMs;
    for (let i = 0; i < count; i += 1) {
      const nxt = at(probe);
      if (!nxt) break;
      out.push(nxt.now.seg);
      probe = nxt.now.endsAtMs;
    }
    return out;
  };
  const nextProgram = (ms: number) => {
    const cur = at(ms);
    if (!cur?.now.program) return null;
    return at(cur.now.program.endMs)?.now.program ?? null;
  };
  return { dayFor, at, after, nextProgram };
}

// ---------------------------------------------------------------- fallback

/**
 * Substitute programming for a segment that cannot play (an R2 file that 404s
 * or never loads): the existing Bastropia rotation (YouTube and site-hosted
 * videos with bumper slates), clipped to the failed segment's remaining time.
 * Every viewer computes the same substitute at the same moment. With no local
 * videos at all it rotates slates only. Never returns null for a live segment.
 */
export function fallbackAt(failed: Segment, program: Program | null, videos: GridVideo[], ms: number, bumpers: BumperSpec[] = DEFAULT_BUMPERS): Playing {
  const local = videos.filter((v) => !v.r2);
  const slots = buildSlots(local.map((v) => ({ ...v, videoId: v.videoId })), bumpers);
  const cur = scheduleAt(slots, ms);
  const clipEnd = failed.endMs;
  if (cur) {
    const startMs = Math.max(cur.startsAtMs, failed.startMs);
    const endMs = Math.min(cur.endsAtMs, clipEnd);
    const id = `${failed.id}~fb${cur.startsAtMs}`;
    const base = { id, startMs, endMs, durationSeconds: (endMs - startMs) / 1000 };
    const seg: Segment =
      cur.slot.type === 'video'
        ? { ...base, type: 'video', video: cur.slot.video as GridVideo, title: cur.slot.video.title, href: (cur.slot.video as GridVideo).href }
        : { ...base, type: 'bumper', kind: cur.slot.kind, title: BUMPER_TITLES[cur.slot.kind] ?? 'Bastropia TV' };
    // Seek-to-live inside the substitute video: where the rotation is, not where the clip began.
    return playing(seg, program, ms, { fallback: true, startsAtMs: cur.startsAtMs, offsetMs: cur.offsetMs, offsetSeconds: cur.offsetSeconds, endsAtMs: endMs, remainingMs: endMs - ms, remainingSeconds: (endMs - ms) / 1000 });
  }
  const kinds = bumpers.map((b) => b.kind);
  const step = 20_000;
  const k = Math.floor((ms - failed.startMs) / step);
  const startMs = failed.startMs + k * step;
  const endMs = Math.min(startMs + step, clipEnd);
  const kind = kinds[((k % kinds.length) + kinds.length) % kinds.length] ?? 'sponsor';
  const seg: Segment = { id: `${failed.id}~fb${startMs}`, startMs, endMs, durationSeconds: (endMs - startMs) / 1000, type: 'bumper', kind, title: BUMPER_TITLES[kind] };
  return playing(seg, program, ms, { fallback: true });
}

// ---------------------------------------------------------------- guide helpers

const hourFormat = new Intl.DateTimeFormat('en-US', { timeZone: TV_TIMEZONE, hour: 'numeric', minute: '2-digit', hour12: true });

/** "7 PM", "9:30 AM", "9:05 PM" in Central Time. */
export function guideTime(ms: number) {
  return hourFormat
    .format(new Date(ms))
    .replace(/[  ]/g, ' ')
    .replace(':00', '');
}

/** The daypart a moment falls in (by Central wall clock). */
export function daypartAt(ms: number): DaypartId {
  const h = centralParts(ms).hour;
  if (h >= 6 && h < 9) return 'morning-news';
  if (h >= 9 && h < 17) return 'daytime-classics';
  if (h >= 17 && h < 22) return 'evening-primetime';
  return 'late-night';
}

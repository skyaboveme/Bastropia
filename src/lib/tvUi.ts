/**
 * /tv YouTube TV-style UI helpers: Live / Guide / Library tabs, the 24-hour
 * Guide time grid, and Library filter/search. Pure and deterministic so the
 * page and tests share the same rules.
 */
import { councilPlaylist, isCityCouncilFilter, type CityCouncilFilter, type CityCouncilVideo } from './tvCityCouncil.ts';
import {
  addDays,
  centralParts,
  centralWallToEpoch,
  guideTime,
  type BroadcastDay,
  type Grid,
  type GridVideo,
  type Program,
} from './tvGrid.ts';
import { publishedStoryVideos, todayNewsVideos, type NewsVideo } from './tvNews.ts';
import { formatClock } from './tvSchedule.ts';

export const TV_TABS = ['live', 'guide', 'library'] as const;
export type TvTab = (typeof TV_TABS)[number];

export const LIBRARY_FILTERS = ['all', 'news', 'stories', 'movies', 'classics', 'council'] as const;
export type LibraryFilter = (typeof LIBRARY_FILTERS)[number];

export const LIBRARY_FILTER_LABELS: Record<LibraryFilter, string> = {
  all: 'All',
  news: "Today's News",
  stories: 'Stories',
  movies: 'Classic Movies',
  classics: 'Classic TV',
  council: 'City Council',
};

export const GUIDE_SLOT_MINUTES = 30;
export const GUIDE_PX_PER_MINUTE = 4;
export const GUIDE_CHANNEL_COL_PX = 168;

export type GuideRowKind = 'live' | 'ondemand';
export type GuideRowId = 'live' | 'movies' | 'classics' | 'news' | 'stories' | 'council';

export type GuideBlock = {
  id: string;
  rowId: GuideRowId;
  title: string;
  subtitle: string;
  startMs: number;
  endMs: number;
  leftPct: number;
  widthPct: number;
  live: boolean;
  onDemand: boolean;
  videoId?: string;
  channelId?: string;
  isNow?: boolean;
};

export type GuideRow = {
  id: GuideRowId;
  label: string;
  kind: GuideRowKind;
  note: string;
  blocks: GuideBlock[];
};

export type GuideSlot = { startMs: number; label: string; leftPct: number };

export type LibraryItem = {
  kind: Exclude<LibraryFilter, 'all'>;
  videoId: string;
  title: string;
  durationSeconds: number;
  poster?: string;
  href?: string;
  source: 'youtube' | 'mp4';
  src?: string;
  vertical?: boolean;
  story?: boolean;
  published?: string;
  city?: string;
  meetingDate?: string;
  sourceLabel?: string;
  channelUrl?: string;
};

export function isTvTab(value: string | null | undefined): value is TvTab {
  return Boolean(value && (TV_TABS as readonly string[]).includes(value));
}

export function isLibraryFilter(value: string | null | undefined): value is LibraryFilter {
  return Boolean(value && (LIBRARY_FILTERS as readonly string[]).includes(value));
}

/** Query `tab` wins, then the hash, then Live. */
export function parseTvTab(search: string, hash: string): TvTab {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const fromQuery = params.get('tab');
  if (isTvTab(fromQuery)) return fromQuery;
  const fromHash = hash.replace(/^#/, '').split(/[/?&]/)[0];
  if (isTvTab(fromHash)) return fromHash;
  return 'live';
}

export function tvTabSearch(tab: TvTab, currentSearch = '') {
  const params = new URLSearchParams(currentSearch.startsWith('?') ? currentSearch.slice(1) : currentSearch);
  params.set('tab', tab);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function tvTabHref(tab: TvTab, pathname = '/tv', currentSearch = '') {
  return `${pathname}${tvTabSearch(tab, currentSearch)}#${tab}`;
}

export function calendarDayBounds(ms: number) {
  const dateKey = centralParts(ms).dateKey;
  return {
    dateKey,
    startMs: centralWallToEpoch(dateKey, 0, 0),
    endMs: centralWallToEpoch(addDays(dateKey, 1), 0, 0),
  };
}

export function daySpanMs(startMs: number, endMs: number) {
  return Math.max(1, endMs - startMs);
}

export function pctOnDay(ms: number, startMs: number, endMs: number) {
  const span = daySpanMs(startMs, endMs);
  return Math.min(100, Math.max(0, ((ms - startMs) / span) * 100));
}

export function nowPlayheadPct(ms: number, startMs: number, endMs: number) {
  return pctOnDay(ms, startMs, endMs);
}

export function guideTimelineWidthPx(startMs: number, endMs: number, pxPerMinute = GUIDE_PX_PER_MINUTE) {
  return Math.round((daySpanMs(startMs, endMs) / 60_000) * pxPerMinute);
}

export function jumpToNowScrollLeft(playheadPx: number, viewportWidth: number, channelColPx = GUIDE_CHANNEL_COL_PX) {
  const visible = Math.max(0, viewportWidth - channelColPx);
  return Math.max(0, playheadPx - visible * 0.28);
}

export function guideSlots(startMs: number, endMs: number, slotMinutes = GUIDE_SLOT_MINUTES): GuideSlot[] {
  const slots: GuideSlot[] = [];
  const step = slotMinutes * 60_000;
  for (let t = startMs; t < endMs; t += step) {
    slots.push({ startMs: t, label: guideTime(t), leftPct: pctOnDay(t, startMs, endMs) });
  }
  return slots;
}

function clipBlock(startMs: number, endMs: number, dayStart: number, dayEnd: number) {
  const start = Math.max(startMs, dayStart);
  const end = Math.min(endMs, dayEnd);
  if (!(end > start)) return null;
  return { startMs: start, endMs: end, leftPct: pctOnDay(start, dayStart, dayEnd), widthPct: pctOnDay(end, dayStart, dayEnd) - pctOnDay(start, dayStart, dayEnd) };
}

function programsOverlapping(grid: Grid, startMs: number, endMs: number): Program[] {
  const keys = new Set<string>();
  keys.add(grid.at(startMs)?.day.dateKey ?? '');
  keys.add(grid.at(Math.max(startMs, endMs - 1))?.day.dateKey ?? '');
  const mid = startMs + Math.floor((endMs - startMs) / 2);
  keys.add(grid.at(mid)?.day.dateKey ?? '');
  const programs: Program[] = [];
  const seen = new Set<string>();
  for (const key of keys) {
    if (!key) continue;
    const day: BroadcastDay = grid.dayFor(key);
    for (const program of day.programs) {
      if (seen.has(program.id)) continue;
      if (program.endMs <= startMs || program.startMs >= endMs) continue;
      seen.add(program.id);
      programs.push(program);
    }
  }
  return programs.sort((a, b) => a.startMs - b.startMs);
}

export function liveGuideBlocks(grid: Grid, nowMs: number): GuideBlock[] {
  const { startMs, endMs } = calendarDayBounds(nowMs);
  const nowId = grid.at(nowMs)?.now.program?.id ?? '';
  return programsOverlapping(grid, startMs, endMs).flatMap((program) => {
    const clip = clipBlock(program.startMs, program.endMs, startMs, endMs);
    if (!clip) return [];
    return [
      {
        id: program.id,
        rowId: 'live' as const,
        title: program.title,
        subtitle: program.subtitle,
        ...clip,
        live: true,
        onDemand: false,
        isNow: program.id === nowId,
      },
    ];
  });
}

function onDemandBlocks(
  rowId: GuideRowId,
  items: { videoId: string; title: string; durationSeconds: number; subtitle?: string }[],
  dayStart: number,
  dayEnd: number,
  channelId: string,
): GuideBlock[] {
  const span = daySpanMs(dayStart, dayEnd);
  const minWidth = span * 0.045;
  let cursor = dayStart;
  const blocks: GuideBlock[] = [];
  for (const item of items) {
    if (cursor >= dayEnd) break;
    const durationMs = Math.max(minWidth, Math.max(60, item.durationSeconds) * 1000);
    const end = Math.min(dayEnd, cursor + durationMs);
    const clip = clipBlock(cursor, end, dayStart, dayEnd);
    if (!clip) break;
    blocks.push({
      id: `${rowId}:${item.videoId}`,
      rowId,
      title: item.title,
      subtitle: item.subtitle ?? 'On demand',
      ...clip,
      live: false,
      onDemand: true,
      videoId: item.videoId,
      channelId,
    });
    cursor = end;
  }
  return blocks;
}

export type GuideSources = {
  movies: GridVideo[];
  classics: GridVideo[];
  news: NewsVideo[];
  stories: NewsVideo[];
  council: CityCouncilVideo[];
};

export function buildGuideRows(grid: Grid, nowMs: number, sources: GuideSources): GuideRow[] {
  const { startMs, endMs } = calendarDayBounds(nowMs);
  const news = todayNewsVideos(sources.news, nowMs);
  return [
    {
      id: 'live',
      label: 'Bastropia 24/7 Live',
      kind: 'live',
      note: 'Shared-clock live channel',
      blocks: liveGuideBlocks(grid, nowMs),
    },
    {
      id: 'movies',
      label: 'Classic Movies',
      kind: 'ondemand',
      note: 'On-demand picks',
      blocks: onDemandBlocks(
        'movies',
        sources.movies.map((v) => ({ videoId: v.videoId, title: v.title, durationSeconds: v.durationSeconds, subtitle: formatClock(v.durationSeconds) })),
        startMs,
        endMs,
        'movies',
      ),
    },
    {
      id: 'classics',
      label: 'Classic TV',
      kind: 'ondemand',
      note: 'On-demand picks',
      blocks: onDemandBlocks(
        'classics',
        sources.classics.map((v) => ({ videoId: v.videoId, title: v.title, durationSeconds: v.durationSeconds, subtitle: formatClock(v.durationSeconds) })),
        startMs,
        endMs,
        'classics',
      ),
    },
    {
      id: 'news',
      label: "Today's News",
      kind: 'ondemand',
      note: 'On-demand · today only',
      blocks: onDemandBlocks(
        'news',
        news.map((v) => ({ videoId: v.videoId, title: v.title, durationSeconds: v.durationSeconds, subtitle: 'Today' })),
        startMs,
        endMs,
        'news',
      ),
    },
    {
      id: 'stories',
      label: 'Stories',
      kind: 'ondemand',
      note: 'On-demand picks',
      blocks: onDemandBlocks(
        'stories',
        publishedStoryVideos(sources.stories).map((v) => ({ videoId: v.videoId, title: v.title, durationSeconds: v.durationSeconds, subtitle: 'Story reel' })),
        startMs,
        endMs,
        'stories',
      ),
    },
    {
      id: 'council',
      label: 'City Council',
      kind: 'ondemand',
      note: 'On demand only · not on the live loop',
      blocks: onDemandBlocks(
        'council',
        sources.council.map((v) => ({
          videoId: v.videoId,
          title: v.title,
          durationSeconds: v.durationSeconds,
          subtitle: `${v.city} · ${v.meetingDate}`,
        })),
        startMs,
        endMs,
        'council',
      ),
    },
  ];
}

/** All uses one 16:9 frame so mixed landscape and portrait cards share a row. Stories keeps 9:16. */
export function libraryThumbFrame(filter: LibraryFilter, item: Pick<LibraryItem, 'kind' | 'vertical'>): 'uniform' | 'portrait' | 'poster' | 'landscape' {
  if (filter === 'all') return 'uniform';
  if (item.vertical || item.kind === 'stories') return 'portrait';
  if (item.kind === 'movies' || item.kind === 'classics') return 'poster';
  return 'landscape';
}

export function libraryThumb(item: { source: string; videoId: string; poster?: string }) {
  if (item.poster) return item.poster;
  if (item.source === 'youtube') return `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`;
  return '';
}

export function formatLibraryDuration(seconds: number) {
  if (!seconds || seconds <= 0) return '';
  return formatClock(seconds);
}

function asLibraryItem(kind: LibraryItem['kind'], video: GridVideo & Partial<CityCouncilVideo> & { href?: string; published?: string; story?: boolean; vertical?: boolean }): LibraryItem {
  return {
    kind,
    videoId: video.videoId,
    title: video.title,
    durationSeconds: video.durationSeconds,
    poster: video.poster,
    href: video.href,
    source: video.source,
    src: video.src,
    vertical: video.vertical || video.short,
    story: video.story,
    published: video.published,
    city: video.city,
    meetingDate: video.meetingDate,
    sourceLabel: video.sourceLabel,
    channelUrl: video.channelUrl,
  };
}

export function libraryCatalog(sources: GuideSources, nowMs: number): LibraryItem[] {
  const news = todayNewsVideos(sources.news, nowMs).map((v) => asLibraryItem('news', v));
  const stories = publishedStoryVideos(sources.stories).map((v) => asLibraryItem('stories', v));
  const movies = sources.movies.map((v) => asLibraryItem('movies', v));
  const classics = sources.classics.map((v) => asLibraryItem('classics', v));
  const council = sources.council.map((v) => asLibraryItem('council', v));
  return [...news, ...stories, ...movies, ...classics, ...council];
}

export function libraryMatches(item: LibraryItem, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [item.title, item.kind, item.city, item.meetingDate, item.sourceLabel, item.href].filter(Boolean).join(' ').toLowerCase();
  return hay.includes(q);
}

export function filterLibrary(
  items: LibraryItem[],
  opts: { filter?: LibraryFilter; query?: string; councilCity?: CityCouncilFilter } = {},
) {
  const filter = opts.filter && isLibraryFilter(opts.filter) ? opts.filter : 'all';
  const city = opts.councilCity && isCityCouncilFilter(opts.councilCity) ? opts.councilCity : 'all';
  const query = opts.query ?? '';
  return items.filter((item) => {
    if (filter !== 'all' && item.kind !== filter) return false;
    if (item.kind === 'council' && city !== 'all' && item.city !== city) return false;
    return libraryMatches(item, query);
  });
}

export function defaultCouncilPlaylist() {
  return councilPlaylist();
}

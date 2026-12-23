import { eventKey } from './time.ts';

export type SeasonPhase = 'christmas' | 'newyear' | 'off';

/** First Chicago calendar day the 2026 Christmas flair is on. */
export const CHRISTMAS_FIRST_DAY = '2026-12-21';
/** Last Chicago calendar day the 2026 Christmas flair stays on, through 23:59:59 CT. */
export const CHRISTMAS_LAST_DAY = '2026-12-26';
export const CHRISTMAS_DAY = '2026-12-25';
export const CHRISTMAS_EVE = '2026-12-24';
export const NEW_YEAR_FIRST_DAY = '2026-12-27';
export const NEW_YEAR_LAST_DAY = '2027-01-02';
export const NEW_YEAR_DAY = '2027-01-01';
export const NEW_YEAR_EVE = '2026-12-31';
export const CHRISTMAS_CLOSURES_HREF =
  '/news/bastrop-county-christmas-week-2026-closures-trash-schedule-eve-services';
export const CHRISTMAS_SNOW_KEY = 'bp_christmas_snow';
export const NEW_YEAR_SPARKLE_KEY = 'bp_newyear_sparkle';

function searchParams(search: string | URLSearchParams | null | undefined) {
  return search instanceof URLSearchParams
    ? search
    : new URLSearchParams(typeof search === 'string' ? search.replace(/^\?/, '') : '');
}

export function christmasOverride(search: string | URLSearchParams | null | undefined): boolean | null {
  const value = searchParams(search).get('christmas');
  if (value === '1') return true;
  if (value === '0') return false;
  return null;
}

/** `?season=` wins over the older `?christmas=` override. */
export function seasonOverride(search: string | URLSearchParams | null | undefined): SeasonPhase | null {
  const params = searchParams(search);
  const season = params.get('season');
  if (season === 'christmas' || season === 'newyear' || season === 'off') return season;
  const christmas = christmasOverride(params);
  if (christmas === true) return 'christmas';
  if (christmas === false) return 'off';
  return null;
}

export function seasonPhase(now = new Date(), override: SeasonPhase | null = null): SeasonPhase {
  if (override === 'christmas' || override === 'newyear' || override === 'off') return override;
  const key = eventKey(now);
  if (key >= CHRISTMAS_FIRST_DAY && key <= CHRISTMAS_LAST_DAY) return 'christmas';
  if (key >= NEW_YEAR_FIRST_DAY && key <= NEW_YEAR_LAST_DAY) return 'newyear';
  return 'off';
}

/** True from Dec. 21 through Dec. 26, 2026 in America/Chicago, unless a query override is set. */
export function isChristmasSeason(now = new Date(), override: boolean | null = null): boolean {
  if (override === true) return true;
  if (override === false) return false;
  return seasonPhase(now) === 'christmas';
}

export function christmasCountdown(now = new Date()): string {
  const key = eventKey(now);
  if (key >= CHRISTMAS_DAY) return 'Merry Christmas from Bastrop!';
  if (key === CHRISTMAS_EVE) return 'Christmas Eve is here!';
  const days = daysUntil(key, CHRISTMAS_DAY);
  if (days === 1) return '1 day until Christmas';
  if (days > 1) return `${days} days until Christmas`;
  return 'Merry Christmas from Bastrop!';
}

export function newYearCountdown(now = new Date()): string {
  const key = eventKey(now);
  if (key >= NEW_YEAR_DAY) return 'Happy New Year, 2027!';
  if (key === NEW_YEAR_EVE) return "New Year's Eve in Bastrop County";
  const days = daysUntil(key, NEW_YEAR_DAY);
  if (days === 1) return '1 day until 2027';
  if (days > 1) return `${days} days until 2027`;
  return 'Happy New Year, 2027!';
}

function daysUntil(fromKey: string, toKey: string) {
  const from = Date.parse(`${fromKey}T00:00:00Z`);
  const to = Date.parse(`${toKey}T00:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

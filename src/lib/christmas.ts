import { eventKey } from './time.ts';

/** First Chicago calendar day the 2026 Christmas flair is on. */
export const CHRISTMAS_FIRST_DAY = '2026-12-21';
/** Last Chicago calendar day the 2026 Christmas flair stays on, through 23:59:59 CT. */
export const CHRISTMAS_LAST_DAY = '2026-12-26';
export const CHRISTMAS_DAY = '2026-12-25';
export const CHRISTMAS_CLOSURES_HREF =
  '/news/bastrop-county-christmas-week-2026-closures-trash-schedule-eve-services';
export const CHRISTMAS_SNOW_KEY = 'bp_christmas_snow';

export function christmasOverride(search: string | URLSearchParams | null | undefined): boolean | null {
  const raw =
    search instanceof URLSearchParams
      ? search
      : new URLSearchParams(typeof search === 'string' ? search.replace(/^\?/, '') : '');
  const value = raw.get('christmas');
  if (value === '1') return true;
  if (value === '0') return false;
  return null;
}

/** True from Dec. 21 through Dec. 26, 2026 in America/Chicago, unless a query override is set. */
export function isChristmasSeason(now = new Date(), override: boolean | null = null): boolean {
  if (override === true) return true;
  if (override === false) return false;
  const key = eventKey(now);
  return key >= CHRISTMAS_FIRST_DAY && key <= CHRISTMAS_LAST_DAY;
}

export function christmasCountdown(now = new Date()): string {
  const key = eventKey(now);
  if (key >= CHRISTMAS_DAY) return 'Merry Christmas';
  const days = daysUntil(key, CHRISTMAS_DAY);
  if (days === 1) return '1 day until Christmas';
  if (days > 1) return `${days} days until Christmas`;
  return 'Merry Christmas';
}

function daysUntil(fromKey: string, toKey: string) {
  const from = Date.parse(`${fromKey}T00:00:00Z`);
  const to = Date.parse(`${toKey}T00:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

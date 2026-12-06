/** Daily listing counts. The public page records these after December 6, 2026. */

export const metricsSince = '2026-12-06';
export const metricsSinceLabel = 'December 6, 2026';

export const listingEventNames = ['view', 'website-click', 'phone-tap', 'directions-tap'] as const;
export type ListingEventName = (typeof listingEventNames)[number];

const botAgent = /bot|crawl|spider|slurp|facebookexternalhit|preview|wget|curl|headless|lighthouse|pingdom|uptime|bytespider|gptbot|claudebot|amazonbot/i;

export function isBotUserAgent(ua: string) {
  const agent = ua.trim();
  if (!agent) return true;
  return botAgent.test(agent);
}

export function listingSlugOk(slug: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80;
}

export function listingEventOk(event: string): event is ListingEventName {
  return (listingEventNames as readonly string[]).includes(event);
}

export function chicagoDate(now: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addIsoDays(iso: string, days: number) {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Monday of the week that contains this Chicago calendar day. */
export function weekStartMonday(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = date.getUTCDay();
  const delta = weekday === 0 ? -6 : 1 - weekday;
  return addIsoDays(iso, delta);
}

export function metricWindows(today: string) {
  const thisStart = weekStartMonday(today);
  const lastStart = addIsoDays(thisStart, -7);
  return {
    today,
    thisStart,
    lastStart,
    lastEnd: addIsoDays(thisStart, -1),
    monthStart: `${today.slice(0, 8)}01`,
  };
}

export type DailyCount = { day: string; event: string; count: number };

export function sumCounts(rows: DailyCount[], event: string, start: string, end: string) {
  return rows.reduce((sum, row) => {
    if (row.event !== event || row.day < start || row.day > end) return sum;
    return sum + (Number(row.count) || 0);
  }, 0);
}

export function eightWeekStarts(today: string) {
  const thisStart = weekStartMonday(today);
  const weeks: { start: string; end: string }[] = [];
  for (let i = 7; i >= 0; i -= 1) {
    const start = addIsoDays(thisStart, -7 * i);
    weeks.push({ start, end: addIsoDays(start, 6) });
  }
  return weeks;
}

export function weekBars(rows: DailyCount[], today: string) {
  return eightWeekStarts(today).map((week) => ({
    ...week,
    views: sumCounts(rows, 'view', week.start, week.end),
  }));
}

export type SqlDb = {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      run(): Promise<unknown>;
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export async function bumpDaily(db: SqlDb, slug: string, day: string, event: ListingEventName) {
  await db
    .prepare(
      `INSERT INTO listing_daily (slug, day, event, count) VALUES (?, ?, ?, 1)
       ON CONFLICT(slug, day, event) DO UPDATE SET count = count + 1`,
    )
    .bind(slug, day, event)
    .run();
}

export async function dailyCounts(db: SqlDb, slug: string, since: string) {
  const listed = await db
    .prepare('SELECT day, event, count FROM listing_daily WHERE slug = ? AND day >= ?')
    .bind(slug, since)
    .all<DailyCount>();
  return listed.results || [];
}

export function sameOrigin(origin: string | null, host: string) {
  if (!origin) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

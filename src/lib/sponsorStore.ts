import { env } from 'cloudflare:workers';
import { chicagoDate } from './listingMetrics.ts';
import type { SponsorDay, SponsorEvent } from './sponsorMetrics.ts';

type Statement = {
  bind(...values: unknown[]): Statement;
  all<T>(): Promise<{ results?: T[] }>;
  run(): Promise<unknown>;
};

type Database = {
  prepare(sql: string): Statement;
};

function database() {
  return (env as { DB?: Database }).DB;
}

function missingTable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /no such table/i.test(message);
}

export async function recordSponsorEvent(event: SponsorEvent, now = new Date()) {
  const db = database();
  if (!db) return false;
  const day = chicagoDate(now);
  const impressions = event.kind === 'impression' ? 1 : 0;
  const clicks = event.kind === 'click' ? 1 : 0;
  try {
    await db
      .prepare(
        `INSERT INTO sponsor_daily (sponsor_id, sponsor_name, placement, page_path, day, impressions, clicks)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(sponsor_id, placement, page_path, day) DO UPDATE SET
           impressions = impressions + excluded.impressions,
           clicks = clicks + excluded.clicks,
           sponsor_name = CASE WHEN excluded.sponsor_name != '' THEN excluded.sponsor_name ELSE sponsor_daily.sponsor_name END`,
      )
      .bind(event.id, event.name, event.placement, event.path, day, impressions, clicks)
      .run();
    return true;
  } catch (error) {
    if (!missingTable(error)) console.error('sponsor event failed', error instanceof Error ? error.message : 'save');
    return false;
  }
}

export async function sponsorDays(sponsorId?: string): Promise<SponsorDay[]> {
  const db = database();
  if (!db) return [];
  try {
    const listed = sponsorId
      ? await db
          .prepare(
            `SELECT sponsor_id, sponsor_name, placement, page_path, day, impressions, clicks
             FROM sponsor_daily WHERE sponsor_id = ? ORDER BY day DESC, placement, page_path`,
          )
          .bind(sponsorId)
          .all<SponsorDay>()
      : await db
          .prepare(
            `SELECT sponsor_id, sponsor_name, placement, page_path, day, impressions, clicks
             FROM sponsor_daily ORDER BY day DESC, sponsor_id, placement, page_path`,
          )
          .all<SponsorDay>();
    return listed.results || [];
  } catch (error) {
    if (!missingTable(error)) console.error('sponsor report failed', error instanceof Error ? error.message : 'read');
    return [];
  }
}

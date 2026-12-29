import { env } from 'cloudflare:workers';
import { STORY_TIP_RATE_LIMIT, STORY_TIP_RATE_WINDOW_MS, type StoryTipRow } from './storyTips';

type Statement = {
  bind(...values: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results?: T[] }>;
  run(): Promise<unknown>;
};

type Database = { prepare(sql: string): Statement };

function database() {
  try {
    return (env as { DB?: Database }).DB;
  } catch {
    return undefined;
  }
}

function missingStore(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /no such table/i.test(message);
}

export async function storyTipRateLimited(ipHash: string, now = new Date()) {
  const db = database();
  if (!db) throw new Error('story tips store missing');
  const since = new Date(now.getTime() - STORY_TIP_RATE_WINDOW_MS).toISOString();
  try {
    const row = await db
      .prepare('SELECT COUNT(*) AS n FROM story_tips WHERE ip_hash = ? AND created_at >= ?')
      .bind(ipHash, since)
      .first<{ n: number }>();
    return Number(row?.n || 0) >= STORY_TIP_RATE_LIMIT;
  } catch (error) {
    if (missingStore(error)) throw new Error('story tips table missing');
    throw error;
  }
}

export async function insertStoryTip(row: StoryTipRow & { ip_hash: string }) {
  const db = database();
  if (!db) throw new Error('story tips store missing');
  try {
    await db
      .prepare(
        `INSERT INTO story_tips (id, created_at, kind, message, name, email, story_slug, ip_hash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(row.id, row.created_at, row.kind, row.message, row.name, row.email, row.story_slug, row.ip_hash)
      .run();
  } catch (error) {
    if (missingStore(error)) throw new Error('story tips table missing');
    throw error;
  }
}

export async function listStoryTips() {
  const db = database();
  if (!db) return [];
  try {
    const found = await db
      .prepare(
        `SELECT id, created_at, kind, message, name, email, story_slug
         FROM story_tips
         ORDER BY created_at DESC
         LIMIT 200`,
      )
      .all<StoryTipRow>();
    return found.results ?? [];
  } catch (error) {
    if (missingStore(error)) return [];
    throw error;
  }
}

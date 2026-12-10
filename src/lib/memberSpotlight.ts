import { env } from 'cloudflare:workers';
import { placeUpgrade } from './intake.ts';
import type { SqlDb } from './ownerAuth.ts';
import { addDays, eventKey } from './time.ts';

function database() {
  return (env as { DB?: SqlDb }).DB;
}

export const includedSpotlightsPerMonth = 2;

export function spotlightMonth(now = new Date()) {
  return eventKey(now).slice(0, 7);
}

export async function spotlightsUsed(email: string, month = spotlightMonth()) {
  const db = database();
  if (!db) return 0;
  try {
    const row = await db
      .prepare('SELECT COUNT(*) AS n FROM member_spotlights WHERE lower(email) = ? AND month = ?')
      .bind(email.trim().toLowerCase(), month)
      .first<{ n: number }>();
    return Number(row?.n || 0);
  } catch {
    return 0;
  }
}

export async function useIncludedSpotlight(email: string, eventId: string) {
  const db = database();
  if (!db) return { ok: false as const, reason: 'database' };
  const month = spotlightMonth();
  const used = await spotlightsUsed(email, month);
  if (used >= includedSpotlightsPerMonth) return { ok: false as const, reason: 'limit', left: 0 };
  const id = crypto.randomUUID();
  try {
    await db
      .prepare('INSERT INTO member_spotlights (id, email, event_id, month, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(id, email.trim().toLowerCase(), eventId, month, new Date().toISOString())
      .run();
  } catch {
    return { ok: false as const, reason: 'table' };
  }
  const until = addDays(eventKey(new Date()), 30);
  try {
    await placeUpgrade({ orderId: id, eventId, tier: 'spotlight', until });
  } catch {
    return { ok: true as const, left: includedSpotlightsPerMonth - used - 1, listed: false };
  }
  return { ok: true as const, left: includedSpotlightsPerMonth - used - 1, listed: true };
}

import { env } from 'cloudflare:workers';
import { endpointHash, type PushSubscriptionRecord } from './push';

type Sql = {
  bind(...values: unknown[]): Sql;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results?: T[] }>;
  run(): Promise<unknown>;
};

type Database = { prepare(sql: string): Sql };

function database() {
  try {
    return (env as { DB?: Database }).DB;
  } catch {
    return undefined;
  }
}

export function pushDb() {
  return database();
}

export async function savePushRow(subscription: PushSubscriptionRecord) {
  const db = database();
  if (!db) return;
  const id = await endpointHash(subscription.endpoint);
  const created = new Date().toISOString();
  try {
    await db
      .prepare(
        `INSERT INTO push_subscriptions (id, endpoint, p256dh, auth, expiration_time, created_at, morning_daily, breaking)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth, expiration_time = excluded.expiration_time, morning_daily = excluded.morning_daily, breaking = excluded.breaking`,
      )
      .bind(
        id,
        subscription.endpoint,
        subscription.keys.p256dh,
        subscription.keys.auth,
        subscription.expirationTime,
        created,
        subscription.topics.morningDaily ? 1 : 0,
        subscription.topics.breaking ? 1 : 0,
      )
      .run();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/no such column/i.test(message)) throw error;
    await db
      .prepare(
        `INSERT INTO push_subscriptions (id, endpoint, p256dh, auth, expiration_time, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth, expiration_time = excluded.expiration_time`,
      )
      .bind(id, subscription.endpoint, subscription.keys.p256dh, subscription.keys.auth, subscription.expirationTime, created)
      .run();
  }
}

export async function deletePushRow(endpoint: string) {
  const db = database();
  if (!db) return;
  const id = await endpointHash(endpoint);
  await db.prepare('DELETE FROM push_alert_sends WHERE subscription_id = ?').bind(id).run();
  await db.prepare('DELETE FROM push_subscriptions WHERE id = ?').bind(id).run();
}

export type StoredPush = PushSubscriptionRecord & { id: string };

export async function listPushRows(): Promise<StoredPush[]> {
  const db = database();
  if (!db) return [];
  try {
    const rows = await db
      .prepare('SELECT id, endpoint, p256dh, auth, expiration_time, morning_daily, breaking FROM push_subscriptions')
      .all<{
        id: string;
        endpoint: string;
        p256dh: string;
        auth: string;
        expiration_time: number | null;
        morning_daily: number | null;
        breaking: number | null;
      }>();
    return (rows.results ?? []).map((row) => ({
      id: row.id,
      endpoint: row.endpoint,
      expirationTime: row.expiration_time,
      keys: { p256dh: row.p256dh, auth: row.auth },
      topics: {
        morningDaily: row.morning_daily !== 0,
        breaking: row.breaking !== 0,
      },
    }));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/no such column/i.test(message) && !/no such table/i.test(message)) throw error;
    const rows = await db
      .prepare('SELECT id, endpoint, p256dh, auth, expiration_time FROM push_subscriptions')
      .all<{ id: string; endpoint: string; p256dh: string; auth: string; expiration_time: number | null }>();
    return (rows.results ?? []).map((row) => ({
      id: row.id,
      endpoint: row.endpoint,
      expirationTime: row.expiration_time,
      keys: { p256dh: row.p256dh, auth: row.auth },
      topics: { morningDaily: true, breaking: true },
    }));
  }
}

export async function recentSendStamps(subscriptionId: string, sinceIso: string) {
  const db = database();
  if (!db) return [];
  const rows = await db
    .prepare('SELECT sent_at FROM push_alert_sends WHERE subscription_id = ? AND sent_at >= ?')
    .bind(subscriptionId, sinceIso)
    .all<{ sent_at: string }>();
  return (rows.results ?? []).map((row) => row.sent_at);
}

export async function alreadySentAlert(alertId: string, subscriptionId: string) {
  const db = database();
  if (!db) return false;
  const row = await db
    .prepare('SELECT alert_id FROM push_alert_sends WHERE alert_id = ? AND subscription_id = ?')
    .bind(alertId, subscriptionId)
    .first<{ alert_id: string }>();
  return Boolean(row);
}

export async function markAlertSent(alertId: string, subscriptionId: string, sentAt: string) {
  const db = database();
  if (!db) return;
  await db
    .prepare('INSERT OR IGNORE INTO push_alert_sends (alert_id, subscription_id, sent_at) VALUES (?, ?, ?)')
    .bind(alertId, subscriptionId, sentAt)
    .run();
}

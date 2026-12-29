import { env } from 'cloudflare:workers';
import {
  MEMORIES_RATE_LIMIT,
  MEMORIES_RATE_WINDOW_MS,
  memoriesPhotoKeyOk,
  type MemoriesEntry,
} from './memoriesContest';

type Statement = {
  bind(...values: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results?: T[] }>;
  run(): Promise<unknown>;
};

type Database = {
  prepare(sql: string): Statement;
};

type MediaBucket = {
  put(
    key: string,
    value: ArrayBuffer | Uint8Array,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } },
  ): Promise<unknown>;
  get(key: string): Promise<{
    body: ReadableStream | null;
    httpMetadata?: { contentType?: string };
    arrayBuffer?: () => Promise<ArrayBuffer>;
  } | null>;
  delete(key: string): Promise<unknown>;
};

function database() {
  return (env as { DB?: Database }).DB;
}

export function memoriesMedia() {
  return (env as { CONTEST_MEDIA?: MediaBucket }).CONTEST_MEDIA;
}

export function memoriesStoreReady() {
  return Boolean(database() && memoriesMedia());
}

function missingStore(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /no such table/i.test(message);
}

export async function memoriesEmailTaken(email: string) {
  const db = database();
  if (!db) throw new Error('memories store missing');
  try {
    const row = await db.prepare('SELECT id FROM memories_entries WHERE email = ?').bind(email).first<{ id: string }>();
    return Boolean(row?.id);
  } catch (error) {
    if (missingStore(error)) throw new Error('memories table missing');
    throw error;
  }
}

export async function memoriesRateLimited(ipHash: string, now = new Date()) {
  const db = database();
  if (!db) throw new Error('memories store missing');
  const since = new Date(now.getTime() - MEMORIES_RATE_WINDOW_MS).toISOString();
  try {
    const row = await db
      .prepare('SELECT COUNT(*) AS n FROM memories_entries WHERE ip_hash = ? AND created_at >= ?')
      .bind(ipHash, since)
      .first<{ n: number }>();
    return Number(row?.n || 0) >= MEMORIES_RATE_LIMIT;
  } catch (error) {
    if (missingStore(error)) throw new Error('memories table missing');
    throw error;
  }
}

export async function saveMemoriesPhoto(key: string, bytes: ArrayBuffer, contentType: string) {
  const media = memoriesMedia();
  if (!media) throw new Error('memories media missing');
  if (!memoriesPhotoKeyOk(key)) throw new Error('bad photo key');
  await media.put(key, bytes, {
    httpMetadata: { contentType, cacheControl: 'private, no-store' },
  });
}

export async function deleteMemoriesPhoto(key: string) {
  const media = memoriesMedia();
  if (!media || !memoriesPhotoKeyOk(key)) return;
  await media.delete(key);
}

export async function readMemoriesPhoto(key: string) {
  const media = memoriesMedia();
  if (!media || !memoriesPhotoKeyOk(key)) return null;
  return media.get(key);
}

export async function insertMemoriesEntry(row: MemoriesEntry & { ip_hash: string }) {
  const db = database();
  if (!db) throw new Error('memories store missing');
  try {
    await db
      .prepare(
        `INSERT INTO memories_entries (
          id, created_at, name, email, city, year_approx, place, story,
          photo_key, photo_type, photo_name, photo_bytes, permission, rules, newsletter, ip_hash
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        row.id,
        row.created_at,
        row.name,
        row.email,
        row.city,
        row.year_approx,
        row.place,
        row.story,
        row.photo_key,
        row.photo_type,
        row.photo_name,
        row.photo_bytes,
        row.permission,
        row.rules,
        row.newsletter,
        row.ip_hash,
      )
      .run();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/unique/i.test(message)) throw new Error('duplicate');
    if (missingStore(error)) throw new Error('memories table missing');
    throw error;
  }
}

export async function listMemoriesEntries() {
  const db = database();
  if (!db) return [];
  try {
    const found = await db
      .prepare(
        `SELECT id, created_at, name, email, city, year_approx, place, story,
                photo_key, photo_type, photo_name, photo_bytes, permission, rules, newsletter,
                gallery_approved
         FROM memories_entries
         ORDER BY created_at DESC`,
      )
      .all<MemoriesEntry>();
    return found.results ?? [];
  } catch (error) {
    if (missingStore(error) || /no such column/i.test(error instanceof Error ? error.message : String(error))) {
      return listMemoriesEntriesLegacy();
    }
    throw error;
  }
}

async function listMemoriesEntriesLegacy() {
  const db = database();
  if (!db) return [];
  try {
    const found = await db
      .prepare(
        `SELECT id, created_at, name, email, city, year_approx, place, story,
                photo_key, photo_type, photo_name, photo_bytes, permission, rules, newsletter
         FROM memories_entries
         ORDER BY created_at DESC`,
      )
      .all<MemoriesEntry>();
    return found.results ?? [];
  } catch (error) {
    if (missingStore(error)) return [];
    throw error;
  }
}

export async function listApprovedMemories() {
  const rows = await listMemoriesEntries();
  return rows.filter((row) => Number(row.gallery_approved) === 1);
}

export async function setMemoriesGalleryApproved(id: string, approved: boolean) {
  const db = database();
  if (!db) throw new Error('memories store missing');
  try {
    await db.prepare('UPDATE memories_entries SET gallery_approved = ? WHERE id = ?').bind(approved ? 1 : 0, id).run();
  } catch (error) {
    if (missingStore(error) || /no such column/i.test(error instanceof Error ? error.message : String(error))) {
      throw new Error('gallery column missing');
    }
    throw error;
  }
}

export async function getMemoriesEntry(id: string) {
  const db = database();
  if (!db) return null;
  try {
    return await db
      .prepare(
        `SELECT id, created_at, name, email, city, year_approx, place, story,
                photo_key, photo_type, photo_name, photo_bytes, permission, rules, newsletter,
                gallery_approved
         FROM memories_entries WHERE id = ?`,
      )
      .bind(id)
      .first<MemoriesEntry>();
  } catch (error) {
    if (missingStore(error) || /no such column/i.test(error instanceof Error ? error.message : String(error))) {
      return getMemoriesEntryLegacy(id);
    }
    throw error;
  }
}

async function getMemoriesEntryLegacy(id: string) {
  const db = database();
  if (!db) return null;
  try {
    return await db
      .prepare(
        `SELECT id, created_at, name, email, city, year_approx, place, story,
                photo_key, photo_type, photo_name, photo_bytes, permission, rules, newsletter
         FROM memories_entries WHERE id = ?`,
      )
      .bind(id)
      .first<MemoriesEntry>();
  } catch (error) {
    if (missingStore(error)) return null;
    throw error;
  }
}

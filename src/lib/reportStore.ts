import { env } from 'cloudflare:workers';
import { isReportStatus, type ReportFields, type ReportStatus } from './report.ts';

type Statement = {
  bind(...values: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results?: T[] }>;
  run(): Promise<unknown>;
};

type Database = { prepare(sql: string): Statement };

export type R2UploadedPart = { partNumber: number; etag: string };

type MultipartUpload = {
  uploadId: string;
  uploadPart(partNumber: number, value: ArrayBuffer | Uint8Array): Promise<R2UploadedPart>;
  complete(parts: R2UploadedPart[]): Promise<unknown>;
  abort(): Promise<void>;
};

export type SubmissionBucket = {
  createMultipartUpload(key: string, options?: { httpMetadata?: { contentType?: string } }): Promise<MultipartUpload>;
  resumeMultipartUpload(key: string, uploadId: string): MultipartUpload;
  get(key: string): Promise<{ body?: ReadableStream; arrayBuffer(): Promise<ArrayBuffer> } | null>;
  put(key: string, value: Uint8Array | ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  delete(keys: string | string[]): Promise<void>;
};

export type SubmissionRow = {
  id: string;
  created_at: string;
  status: ReportStatus;
  what: string;
  town: string;
  happened_at: string;
  link: string;
  credit_name: string;
  email: string;
  phone: string;
  rights: number;
  correspondent: number;
};

export type SubmissionFileRow = {
  id: string;
  submission_id: string;
  r2_key: string;
  clean_key: string;
  name: string;
  kind: 'photo' | 'video';
  content_type: string;
  bytes: number;
  exif_stripped: number;
};

export type UploadRow = {
  key: string;
  upload_id: string;
  subject: string;
  name: string;
  kind: 'photo' | 'video';
  content_type: string;
  bytes: number;
  created_at: string;
  completed: number;
};

export function submissionDb() {
  return (env as { DB?: Database }).DB;
}

export function submissionBucket() {
  return (env as { SUBMISSIONS?: SubmissionBucket }).SUBMISSIONS;
}

function id(prefix: string) {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `${prefix}${[...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

export async function countHits(bucket: string, subject: string, since: string) {
  const db = submissionDb();
  if (!db) return null;
  const row = await db.prepare('SELECT COUNT(*) AS n FROM submission_hits WHERE bucket = ? AND subject = ? AND created_at >= ?').bind(bucket, subject, since).first<{ n: number }>();
  return Number(row?.n || 0);
}

export async function addHit(bucket: string, subject: string, at: string) {
  const db = submissionDb();
  if (!db) return false;
  await db.prepare('INSERT INTO submission_hits (bucket, subject, created_at) VALUES (?, ?, ?)').bind(bucket, subject, at).run();
  return true;
}

export async function insertUpload(row: Omit<UploadRow, 'completed'>) {
  const db = submissionDb();
  if (!db) return false;
  await db
    .prepare(`INSERT INTO submission_uploads (key, upload_id, subject, name, kind, content_type, bytes, created_at, completed) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`)
    .bind(row.key, row.upload_id, row.subject, row.name, row.kind, row.content_type, row.bytes, row.created_at)
    .run();
  return true;
}

export async function readUpload(key: string) {
  const db = submissionDb();
  if (!db) return null;
  return db.prepare('SELECT * FROM submission_uploads WHERE key = ?').bind(key).first<UploadRow>();
}

export async function completeUpload(key: string) {
  const db = submissionDb();
  if (!db) return false;
  await db.prepare('UPDATE submission_uploads SET completed = 1 WHERE key = ?').bind(key).run();
  return true;
}

export async function claimUploads(keys: string[], subject: string, since: string) {
  const db = submissionDb();
  if (!db) return null;
  const rows: UploadRow[] = [];
  for (const key of keys) {
    const row = await db
      .prepare('SELECT * FROM submission_uploads WHERE key = ? AND subject = ? AND completed = 1 AND created_at >= ?')
      .bind(key, subject, since)
      .first<UploadRow>();
    if (!row) return null;
    rows.push(row);
  }
  return rows;
}

export async function saveSubmission(report: ReportFields, files: UploadRow[]) {
  const db = submissionDb();
  if (!db) return '';
  const submissionId = id('RPT-');
  const createdAt = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO submissions (id, created_at, status, what, town, happened_at, link, credit_name, email, phone, rights, correspondent)
       VALUES (?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    )
    .bind(
      submissionId,
      createdAt,
      report.what,
      report.town,
      report.happenedAt,
      report.link,
      report.creditName,
      report.email,
      report.phone,
      report.correspondent ? 1 : 0,
    )
    .run();
  for (const file of files) {
    await db
      .prepare(
        `INSERT INTO submission_files (id, submission_id, r2_key, clean_key, name, kind, content_type, bytes, exif_stripped)
         VALUES (?, ?, ?, '', ?, ?, ?, ?, 0)`,
      )
      .bind(id('RF-'), submissionId, file.key, file.name, file.kind, file.content_type, file.bytes)
      .run();
  }
  return submissionId;
}

export async function listSubmissions() {
  const db = submissionDb();
  if (!db) return null;
  const rows = await db.prepare('SELECT * FROM submissions ORDER BY created_at DESC LIMIT 80').all<SubmissionRow>();
  return rows.results || [];
}

export async function listSubmissionFiles(submissionId: string) {
  const db = submissionDb();
  if (!db) return [];
  const rows = await db.prepare('SELECT * FROM submission_files WHERE submission_id = ? ORDER BY name').bind(submissionId).all<SubmissionFileRow>();
  return rows.results || [];
}

export async function readSubmissionFile(fileId: string) {
  const db = submissionDb();
  if (!db) return null;
  return db.prepare('SELECT * FROM submission_files WHERE id = ?').bind(fileId).first<SubmissionFileRow>();
}

export async function updateSubmission(id: string, patch: { status?: ReportStatus; creditName?: string }) {
  const db = submissionDb();
  if (!db) return false;
  if (patch.status && !isReportStatus(patch.status)) return false;
  if (patch.status) await db.prepare('UPDATE submissions SET status = ? WHERE id = ?').bind(patch.status, id).run();
  if (patch.creditName !== undefined) {
    await db.prepare('UPDATE submissions SET credit_name = ? WHERE id = ?').bind(patch.creditName.slice(0, 80), id).run();
  }
  return true;
}

export async function markFileClean(fileId: string, cleanKey: string) {
  const db = submissionDb();
  if (!db) return false;
  await db.prepare('UPDATE submission_files SET clean_key = ?, exif_stripped = 1 WHERE id = ?').bind(cleanKey, fileId).run();
  return true;
}

export function newObjectKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `report/in/${[...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

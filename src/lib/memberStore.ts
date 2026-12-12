import { env } from 'cloudflare:workers';
import { publicName, splitDisplayName } from './memberGate.ts';
import type { ProfileInput } from './memberProfile.ts';
import type { SqlDb } from './ownerAuth.ts';

function database() {
  return (env as { DB?: SqlDb }).DB;
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function missingTable(error: unknown) {
  return /no such table/i.test(errorText(error));
}

function missingColumn(error: unknown) {
  return /no such column/i.test(errorText(error));
}

export type MemberProfile = {
  user_id: string;
  first_name: string;
  last_initial: string;
  town: string;
  display_name: string;
  zip: string;
  school_district: string;
  school_note: string;
  work_location: string;
  power_company: string;
  /** False when this database does not have the onboarding columns yet. */
  fieldsReady: boolean;
  /** The name shown in the form. Falls back to the public first name. */
  name: string;
};

export type MemberReview = {
  id: string;
  business_id: string;
  body: string;
  status: string;
  created_at: string;
  first_name: string;
  last_initial: string;
  town: string;
  reply: string;
};

export function profileLabel(row: { first_name: string; last_initial: string; town: string }) {
  const name = publicName(row.first_name, row.last_initial);
  return row.town ? `${name}, ${row.town}` : name;
}

export async function saveSignup(email: string, first: string, initial: string, town: string, now = new Date()) {
  const db = database();
  if (!db) return;
  const expires = new Date(now.getTime() + 20 * 60 * 1000).toISOString();
  await db
    .prepare(
      `INSERT INTO member_signups (email, first_name, last_initial, town, expires_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(email) DO UPDATE SET first_name = excluded.first_name, last_initial = excluded.last_initial, town = excluded.town, expires_at = excluded.expires_at`,
    )
    .bind(email, first, initial, town, expires)
    .run();
}

export async function applySignupProfile(
  db: SqlDb | undefined,
  user: { id: string; email: string; fallbackFirst: string; fallbackLast: string },
) {
  if (!db) return;
  const signup = await db
    .prepare('SELECT first_name, last_initial, town, expires_at FROM member_signups WHERE email = ?')
    .bind(user.email)
    .first<{ first_name: string; last_initial: string; town: string; expires_at: string }>();
  const fresh = signup && Date.parse(signup.expires_at) > Date.now();
  const first = fresh ? signup.first_name : user.fallbackFirst;
  const initial = (fresh ? signup.last_initial : user.fallbackLast).replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase();
  const town = fresh ? signup.town : '';
  const label = publicName(first, initial);
  const now = new Date().toISOString();
  await db.prepare('UPDATE user SET name = ? WHERE id = ?').bind(label, user.id).run();
  await db
    .prepare(
      `INSERT INTO member_profiles (user_id, first_name, last_initial, town, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO NOTHING`,
    )
    .bind(user.id, first, initial, town, now)
    .run();
  if (fresh) await db.prepare('DELETE FROM member_signups WHERE email = ?').bind(user.email).run();
}

function emptyPrivate(row: { user_id: string; first_name: string; last_initial: string; town: string }, fieldsReady: boolean): MemberProfile {
  return {
    ...row,
    display_name: '',
    zip: '',
    school_district: '',
    school_note: '',
    work_location: '',
    power_company: '',
    fieldsReady,
    name: row.first_name,
  };
}

export async function profileFor(userId: string) {
  const db = database();
  if (!db) return null;
  try {
    const row = await db
      .prepare(
        `SELECT user_id, first_name, last_initial, town,
                COALESCE(display_name, '') AS display_name,
                COALESCE(zip, '') AS zip,
                COALESCE(school_district, '') AS school_district,
                COALESCE(school_note, '') AS school_note,
                COALESCE(work_location, '') AS work_location,
                COALESCE(power_company, '') AS power_company
         FROM member_profiles WHERE user_id = ?`,
      )
      .bind(userId)
      .first<{
        user_id: string;
        first_name: string;
        last_initial: string;
        town: string;
        display_name: string;
        zip: string;
        school_district: string;
        school_note: string;
        work_location: string;
        power_company: string;
      }>();
    if (!row) return null;
    return { ...row, fieldsReady: true, name: row.display_name || row.first_name };
  } catch (error) {
    if (missingTable(error)) return null;
    if (!missingColumn(error)) throw error;
  }
  try {
    const row = await db
      .prepare('SELECT user_id, first_name, last_initial, town FROM member_profiles WHERE user_id = ?')
      .bind(userId)
      .first<{ user_id: string; first_name: string; last_initial: string; town: string }>();
    if (!row) return null;
    return emptyPrivate(row, false);
  } catch (error) {
    if (missingTable(error)) return null;
    throw error;
  }
}

export async function saveMemberProfile(userId: string, fields: ProfileInput) {
  const db = database();
  if (!db) return 'missing' as const;
  const current = await profileFor(userId);
  if (current && !current.fieldsReady) return 'unavailable' as const;
  const parts = splitDisplayName(fields.name);
  const initial = parts.last.replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase();
  const now = new Date().toISOString();
  try {
    await db.prepare('UPDATE user SET name = ? WHERE id = ?').bind(publicName(parts.first, initial), userId).run();
    await db
      .prepare(
        `INSERT INTO member_profiles (
           user_id, first_name, last_initial, town, created_at, display_name, zip, school_district, school_note, work_location, power_company
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           first_name = excluded.first_name,
           last_initial = excluded.last_initial,
           town = excluded.town,
           display_name = excluded.display_name,
           zip = excluded.zip,
           school_district = excluded.school_district,
           school_note = excluded.school_note,
           work_location = excluded.work_location,
           power_company = excluded.power_company`,
      )
      .bind(userId, parts.first, initial, fields.town, now, fields.name, fields.zip, fields.school_district, fields.school_note, fields.work_location, fields.power_company)
      .run();
    return 'saved' as const;
  } catch (error) {
    if (missingColumn(error)) return 'unavailable' as const;
    throw error;
  }
}

export async function setProfileTown(userId: string, town: string) {
  const db = database();
  if (!db) return;
  await db.prepare('UPDATE member_profiles SET town = ? WHERE user_id = ?').bind(town, userId).run();
}

export async function addSuggestion(memberId: string, kind: 'tip' | 'suggestion', body: string, town: string) {
  const db = database();
  if (!db) return;
  await db
    .prepare('INSERT INTO member_suggestions (id, member_id, kind, body, town, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), memberId, kind, body.slice(0, 2000), town, 'new', new Date().toISOString())
    .run();
}

export async function suggestionsFor(memberId: string) {
  const db = database();
  if (!db) return [];
  try {
    const rows = await db
      .prepare('SELECT id, kind, body, town, status, created_at FROM member_suggestions WHERE member_id = ? ORDER BY created_at DESC LIMIT 40')
      .bind(memberId)
      .all<{ id: string; kind: string; body: string; town: string; status: string; created_at: string }>();
    return rows.results || [];
  } catch (error) {
    if (missingTable(error)) return [];
    throw error;
  }
}

export async function submissionsForEmail(email: string) {
  const db = database();
  if (!db) return [];
  try {
    const rows = await db
      .prepare('SELECT id, status, what, town, created_at FROM submissions WHERE email = ? ORDER BY created_at DESC LIMIT 40')
      .bind(email)
      .all<{ id: string; status: string; what: string; town: string; created_at: string }>();
    return rows.results || [];
  } catch (error) {
    if (missingTable(error)) return [];
    throw error;
  }
}

export async function reviewsForMember(memberId: string) {
  const db = database();
  if (!db) return [];
  try {
    const rows = await db
      .prepare('SELECT id, business_id, body, status, created_at FROM directory_reviews WHERE member_id = ? ORDER BY created_at DESC')
      .bind(memberId)
      .all<{ id: string; business_id: string; body: string; status: string; created_at: string }>();
    return rows.results || [];
  } catch (error) {
    if (missingTable(error)) return [];
    throw error;
  }
}

export async function publicReviews(businessId: string) {
  const db = database();
  if (!db) return [];
  try {
    const rows = await db
      .prepare(
        `SELECT r.id, r.body, r.created_at, p.first_name, p.last_initial, p.town, COALESCE(y.body, '') AS reply
         FROM directory_reviews r
         JOIN member_profiles p ON p.user_id = r.member_id
         LEFT JOIN review_replies y ON y.review_id = r.id
         WHERE r.business_id = ? AND r.status = 'approved'
         ORDER BY r.created_at DESC`,
      )
      .bind(businessId)
      .all<{ id: string; body: string; created_at: string; first_name: string; last_initial: string; town: string; reply: string }>();
    return rows.results || [];
  } catch (error) {
    if (missingTable(error)) return [];
    throw error;
  }
}

export async function saveReview(memberId: string, businessId: string, body: string) {
  const db = database();
  if (!db) return 'missing' as const;
  const text = body.trim().slice(0, 2000);
  if (text.length < 8) return 'short' as const;
  const now = new Date().toISOString();
  try {
    await db
      .prepare(
        'INSERT INTO directory_reviews (id, member_id, business_id, body, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(crypto.randomUUID(), memberId, businessId, text, 'pending', now, now)
      .run();
    return 'saved' as const;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/unique/i.test(message)) return 'exists' as const;
    throw error;
  }
}

export async function fileReport(memberId: string, reviewId: string, reason: string) {
  const db = database();
  if (!db) return;
  const review = await db.prepare('SELECT id, status FROM directory_reviews WHERE id = ?').bind(reviewId).first<{ id: string; status: string }>();
  if (!review) return;
  await db
    .prepare('INSERT INTO content_reports (id, member_id, review_id, reason, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), memberId, reviewId, reason.trim().slice(0, 500), 'new', new Date().toISOString())
    .run();
  const after = await db.prepare('SELECT status FROM directory_reviews WHERE id = ?').bind(reviewId).first<{ status: string }>();
  if (after && after.status !== review.status) throw new Error('report changed the review');
}

export async function pendingReviews() {
  const db = database();
  if (!db) return [];
  const rows = await db
    .prepare(
      `SELECT r.id, r.business_id, r.body, r.status, r.created_at, p.first_name, p.last_initial, p.town, '' AS reply
       FROM directory_reviews r JOIN member_profiles p ON p.user_id = r.member_id
       WHERE r.status = 'pending' ORDER BY r.created_at ASC LIMIT 80`,
    )
    .bind()
    .all<MemberReview>();
  return rows.results || [];
}

export async function setReviewStatus(id: string, status: 'approved' | 'declined') {
  const db = database();
  if (!db) return;
  await db.prepare('UPDATE directory_reviews SET status = ?, updated_at = ? WHERE id = ?').bind(status, new Date().toISOString(), id).run();
}

export async function saveReply(reviewId: string, body: string) {
  const db = database();
  if (!db) return;
  const text = body.trim().slice(0, 2000);
  if (!text) return;
  await db
    .prepare(
      `INSERT INTO review_replies (id, review_id, body, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(review_id) DO UPDATE SET body = excluded.body`,
    )
    .bind(crypto.randomUUID(), reviewId, text, new Date().toISOString())
    .run();
}

export async function openReports() {
  const db = database();
  if (!db) return [];
  const rows = await db
    .prepare(
      `SELECT c.id, c.reason, c.status, c.created_at, c.review_id, r.business_id, r.body, r.status AS review_status
       FROM content_reports c JOIN directory_reviews r ON r.id = c.review_id
       WHERE c.status = 'new' ORDER BY c.created_at ASC LIMIT 80`,
    )
    .bind()
    .all<{ id: string; reason: string; status: string; created_at: string; review_id: string; business_id: string; body: string; review_status: string }>();
  return rows.results || [];
}

export async function handleReport(id: string) {
  const db = database();
  if (!db) return;
  await db.prepare(`UPDATE content_reports SET status = 'handled' WHERE id = ?`).bind(id).run();
}

export async function deleteCurrentMemberSession(userId: string, sessionId: string) {
  const db = database();
  if (!db || !userId || !sessionId) return;
  await db.prepare('DELETE FROM session WHERE id = ? AND userId = ?').bind(sessionId, userId).run();
}

export async function deleteMember(userId: string, email: string) {
  const db = database();
  if (!db) return;
  await db
    .prepare('DELETE FROM content_reports WHERE member_id = ? OR review_id IN (SELECT id FROM directory_reviews WHERE member_id = ?)')
    .bind(userId, userId)
    .run();
  await db.prepare('DELETE FROM review_replies WHERE review_id IN (SELECT id FROM directory_reviews WHERE member_id = ?)').bind(userId).run();
  await db.prepare('DELETE FROM directory_reviews WHERE member_id = ?').bind(userId).run();
  await db.prepare('DELETE FROM member_suggestions WHERE member_id = ?').bind(userId).run();
  await db.prepare('DELETE FROM member_profiles WHERE user_id = ?').bind(userId).run();
  await db.prepare('DELETE FROM member_signups WHERE email = ?').bind(email).run();
  await db.prepare('DELETE FROM session WHERE userId = ?').bind(userId).run();
  await db.prepare('DELETE FROM account WHERE userId = ?').bind(userId).run();
  await db.prepare('DELETE FROM user WHERE id = ?').bind(userId).run();
}

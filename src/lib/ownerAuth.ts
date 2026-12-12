import { isLocalHost } from './auth.ts';
import { bearerMatches, secretMatches } from './claimKit.ts';

/** Magic-link sign-in for an approved directory claim. Tokens are stored hashed. */

export const ownerCookieName = 'bastropia_owner';
export const magicLinkMinutes = 20;
export const sessionDays = 30;
export const loginEmailLimit = 5;
export const loginIpLimit = 30;
export const loginWindowMs = 30 * 60 * 1000;

export const ownerSignInMessage =
  'If that email is on an approved listing, a sign-in link is on its way. The link works once and expires in 20 minutes.';

/** A delivered link looks like success. A failed send must not. */
export function ownerLoginRedirect(delivered: boolean) {
  return delivered ? '/owner?check=1' : '/owner?error=signin';
}

export type SqlStatement = {
  bind(...values: unknown[]): SqlStatement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results?: T[] }>;
  run(): Promise<unknown>;
};

export type SqlDb = {
  prepare(sql: string): SqlStatement;
};

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase().slice(0, 200);
}

export function emailLooksOk(value: string) {
  const email = normalizeEmail(value);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function hashToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export function expiresAt(now: Date, ms: number) {
  return new Date(now.getTime() + ms).toISOString();
}

export function tokenStillValid(expires: string, usedAt: string, now: Date) {
  if (usedAt) return false;
  const at = Date.parse(expires);
  return Number.isFinite(at) && at > now.getTime();
}

export function sessionStillValid(expires: string, now: Date) {
  const at = Date.parse(expires);
  return Number.isFinite(at) && at > now.getTime();
}

export type ClaimEmailRow = {
  ownerEmail: string;
  listingEmail: string;
  claimStatus: string;
};

/** An approved claim matches the claimant email or the listing's own email. */
export function emailOwnsListing(email: string, row: ClaimEmailRow) {
  if (row.claimStatus !== 'verified') return false;
  const want = normalizeEmail(email);
  if (!emailLooksOk(want)) return false;
  const owner = normalizeEmail(row.ownerEmail);
  const listing = normalizeEmail(row.listingEmail);
  return (owner !== '' && owner === want) || (listing !== '' && listing === want);
}

export function loginDecision(input: { emailOk: boolean; matches: boolean; emailLimited: boolean; ipLimited: boolean }) {
  return {
    response: ownerSignInMessage,
    send: input.emailOk && input.matches && !input.emailLimited && !input.ipLimited,
  };
}

export function ownerCookieMaxAge() {
  return sessionDays * 24 * 60 * 60;
}

export function rateLimited(hits: number, limit: number) {
  return hits > limit;
}

type LimitRow = { hits: number; reset_at: string };

/** Increments a windowed counter. Returns the count after this request. */
export async function bumpLimit(db: SqlDb, bucket: string, now: Date, windowMs = loginWindowMs) {
  const row = await db.prepare('SELECT hits, reset_at FROM owner_login_limits WHERE bucket = ?').bind(bucket).first<LimitRow>();
  const reset = row ? Date.parse(row.reset_at) : 0;
  if (!row || !Number.isFinite(reset) || reset <= now.getTime()) {
    const next = expiresAt(now, windowMs);
    await db
      .prepare(
        `INSERT INTO owner_login_limits (bucket, hits, reset_at) VALUES (?, 1, ?)
         ON CONFLICT(bucket) DO UPDATE SET hits = 1, reset_at = excluded.reset_at`,
      )
      .bind(bucket, next)
      .run();
    return 1;
  }
  const hits = Number(row.hits) + 1;
  await db.prepare('UPDATE owner_login_limits SET hits = ? WHERE bucket = ?').bind(hits, bucket).run();
  return hits;
}

type TokenRow = { email: string; expires_at: string; used_at: string };

export async function storeLoginToken(db: SqlDb, tokenHash: string, email: string, now: Date) {
  await db
    .prepare('INSERT INTO owner_login_tokens (token_hash, email, expires_at, used_at) VALUES (?, ?, ?, ?)')
    .bind(tokenHash, normalizeEmail(email), expiresAt(now, magicLinkMinutes * 60 * 1000), '')
    .run();
}

/**
 * Marks a token used and returns its email. A second call returns null.
 * The update matches used_at = '' so two requests cannot both succeed.
 */
export async function consumeLoginToken(db: SqlDb, tokenHash: string, now: Date) {
  const row = await db
    .prepare('SELECT email, expires_at, used_at FROM owner_login_tokens WHERE token_hash = ?')
    .bind(tokenHash)
    .first<TokenRow>();
  if (!row || !tokenStillValid(row.expires_at, row.used_at, now)) return null;
  const used = now.toISOString();
  await db
    .prepare('UPDATE owner_login_tokens SET used_at = ? WHERE token_hash = ? AND used_at = ?')
    .bind(used, tokenHash, '')
    .run();
  const again = await db
    .prepare('SELECT email, expires_at, used_at FROM owner_login_tokens WHERE token_hash = ?')
    .bind(tokenHash)
    .first<TokenRow>();
  if (!again || again.used_at !== used) return null;
  return normalizeEmail(again.email);
}

export async function storeSession(db: SqlDb, tokenHash: string, email: string, now: Date) {
  await db
    .prepare('INSERT INTO owner_sessions (token_hash, email, expires_at) VALUES (?, ?, ?)')
    .bind(tokenHash, normalizeEmail(email), expiresAt(now, sessionDays * 24 * 60 * 60 * 1000))
    .run();
}

export async function sessionEmail(db: SqlDb, tokenHash: string, now: Date) {
  const row = await db
    .prepare('SELECT email, expires_at FROM owner_sessions WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ email: string; expires_at: string }>();
  if (!row || !sessionStillValid(row.expires_at, now)) return null;
  return normalizeEmail(row.email);
}

export async function deleteSession(db: SqlDb, tokenHash: string) {
  await db.prepare('DELETE FROM owner_sessions WHERE token_hash = ?').bind(tokenHash).run();
}

export function reviewAllowed(input: {
  hostname: string;
  cookie?: string;
  authorization: string | null;
  deskKey: string;
  pushToken: string;
}) {
  if (input.deskKey && secretMatches(input.cookie || '', input.deskKey)) return true;
  if (input.pushToken && secretMatches(input.cookie || '', input.pushToken)) return true;
  if (input.deskKey && bearerMatches(input.authorization, input.deskKey)) return true;
  if (input.pushToken && bearerMatches(input.authorization, input.pushToken)) return true;
  return !input.deskKey && !input.pushToken && isLocalHost(input.hostname);
}

export function magicLinkMessage(link: string) {
  return [
    'Sign in to your Bastropia listing.',
    '',
    'This link works once and expires in 20 minutes:',
    link,
    '',
    'If you did not ask for this, you can ignore it.',
  ].join('\n');
}

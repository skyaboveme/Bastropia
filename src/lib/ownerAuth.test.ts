import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bumpLimit,
  consumeLoginToken,
  emailLooksOk,
  emailOwnsListing,
  hashToken,
  loginDecision,
  loginEmailLimit,
  magicLinkMinutes,
  newToken,
  ownerCookieMaxAge,
  ownerSignInMessage,
  rateLimited,
  reviewAllowed,
  sessionDays,
  storeLoginToken,
  tokenStillValid,
  type SqlDb,
} from './ownerAuth.ts';

test('an approved claim matches the claimant email or the listing email', () => {
  const row = { ownerEmail: 'kish@ziplostpines.com', listingEmail: 'info@ziplostpines.com', claimStatus: 'verified' };
  assert.equal(emailOwnsListing('kish@ziplostpines.com', row), true);
  assert.equal(emailOwnsListing('INFO@ziplostpines.com', row), true);
  assert.equal(emailOwnsListing('other@ziplostpines.com', row), false);
  assert.equal(emailOwnsListing('kish@ziplostpines.com', { ...row, claimStatus: 'pending' }), false);
  assert.equal(emailLooksOk('not-an-email'), false);
});

test('the sign-in response does not say whether the email matched', () => {
  const matched = loginDecision({ emailOk: true, matches: true, emailLimited: false, ipLimited: false });
  const missed = loginDecision({ emailOk: true, matches: false, emailLimited: false, ipLimited: false });
  const limited = loginDecision({ emailOk: true, matches: true, emailLimited: true, ipLimited: false });
  assert.equal(matched.response, missed.response);
  assert.equal(matched.response, ownerSignInMessage);
  assert.equal(matched.send, true);
  assert.equal(missed.send, false);
  assert.equal(limited.send, false);
  assert.equal(loginDecision({ emailOk: false, matches: true, emailLimited: false, ipLimited: false }).send, false);
});

function memoryDb() {
  const tokens = new Map<string, { email: string; expires_at: string; used_at: string }>();
  const limits = new Map<string, { hits: number; reset_at: string }>();
  const db = {
    prepare(sql: string) {
      return {
        bind(...values: unknown[]) {
          return {
            async run() {
              if (sql.startsWith('INSERT INTO owner_login_tokens')) {
                tokens.set(String(values[0]), {
                  email: String(values[1]),
                  expires_at: String(values[2]),
                  used_at: String(values[3]),
                });
              } else if (sql.startsWith('UPDATE owner_login_tokens')) {
                const row = tokens.get(String(values[1]));
                if (row && row.used_at === values[2]) row.used_at = String(values[0]);
              } else if (sql.startsWith('INSERT INTO owner_login_limits')) {
                limits.set(String(values[0]), { hits: 1, reset_at: String(values[1]) });
              } else if (sql.startsWith('UPDATE owner_login_limits')) {
                const row = limits.get(String(values[1]));
                if (row) row.hits = Number(values[0]);
              }
            },
            async first<T>() {
              if (sql.includes('FROM owner_login_tokens')) return (tokens.get(String(values[0])) as T) || null;
              if (sql.includes('FROM owner_login_limits')) return (limits.get(String(values[0])) as T) || null;
              return null;
            },
            async all<T>() {
              return { results: [] as T[] };
            },
            bind() {
              return this;
            },
          };
        },
      };
    },
  };
  return db as unknown as SqlDb;
}

test('a login token is stored hashed, expires, and works once', async () => {
  const db = memoryDb();
  const now = new Date('2026-12-06T15:00:00.000Z');
  const token = newToken();
  const hashed = await hashToken(token);
  assert.notEqual(hashed, token);
  await storeLoginToken(db, hashed, 'Owner@Example.com', now);
  assert.equal(await consumeLoginToken(db, hashed, now), 'owner@example.com');
  assert.equal(await consumeLoginToken(db, hashed, now), null);
  assert.equal(tokenStillValid(new Date(now.getTime() + magicLinkMinutes * 60_000).toISOString(), '', now), true);
  assert.equal(tokenStillValid(now.toISOString(), '', new Date(now.getTime() + 1000)), false);
  assert.equal(ownerCookieMaxAge(), sessionDays * 24 * 60 * 60);
});

test('login attempts stop after the email limit', async () => {
  const db = memoryDb();
  const now = new Date('2026-12-06T15:00:00.000Z');
  let hits = 0;
  for (let i = 0; i < loginEmailLimit + 1; i += 1) hits = await bumpLimit(db, 'e:abc', now);
  assert.equal(hits, loginEmailLimit + 1);
  assert.equal(rateLimited(hits, loginEmailLimit), true);
  assert.equal(rateLimited(loginEmailLimit, loginEmailLimit), false);
});

test('review accepts the desk key or the push admin token', () => {
  assert.equal(reviewAllowed({ hostname: 'bastropia.com', cookie: 'desk', authorization: null, deskKey: 'desk', pushToken: '' }), true);
  assert.equal(reviewAllowed({ hostname: 'bastropia.com', cookie: '', authorization: 'Bearer push', deskKey: '', pushToken: 'push' }), true);
  assert.equal(reviewAllowed({ hostname: 'bastropia.com', cookie: 'nope', authorization: null, deskKey: 'desk', pushToken: 'push' }), false);
  assert.equal(reviewAllowed({ hostname: '127.0.0.1', cookie: '', authorization: null, deskKey: '', pushToken: '' }), true);
  assert.equal(reviewAllowed({ hostname: 'bastropia.com', cookie: '', authorization: null, deskKey: '', pushToken: '' }), false);
});

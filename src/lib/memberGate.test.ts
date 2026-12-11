import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { deskAuthorized } from './auth.ts';
import {
  memberSessionCookie,
  publicName,
  reviewIsPublic,
  splitDisplayName,
  staffAccess,
  statusAfterReport,
  townSetCookies,
} from './memberGate.ts';
import { hashToken, sessionEmail, type SqlDb } from './ownerAuth.ts';
import { chosenTown } from './townChoice.ts';

test('the public name is a first name, a last initial, and nothing else', () => {
  assert.equal(publicName('Jane', 'Doe'), 'Jane D.');
  assert.equal(publicName('  Ann Marie ', 'smith'), 'Ann Marie S.');
  assert.equal(publicName('Sam', ''), 'Sam');
  const parts = splitDisplayName('Jane Doe');
  assert.equal(publicName(parts.first, parts.last), 'Jane D.');
  assert.equal(publicName(splitDisplayName('Jane D.').first, splitDisplayName('Jane D.').last), 'Jane D.');
});

test('a member session never opens the desk or an owner page', () => {
  const previous = process.env.BASTROPIA_DESK_KEY;
  process.env.BASTROPIA_DESK_KEY = 'desk-secret-value';
  const memberToken = 'member-session-token-not-the-desk-key';
  try {
    assert.equal(deskAuthorized('bastropia.com', memberToken), false);
    assert.equal(deskAuthorized('bastropia.com', process.env.BASTROPIA_DESK_KEY), true);
    assert.equal(
      staffAccess({
        path: '/desk',
        hostname: 'bastropia.com',
        deskCookie: memberToken,
        memberCookie: memberToken,
        ownerSessionFound: false,
      }),
      'deny',
    );
    assert.equal(
      staffAccess({
        path: '/desk/reviews',
        hostname: 'bastropia.com',
        deskCookie: process.env.BASTROPIA_DESK_KEY,
        memberCookie: memberToken,
        ownerSessionFound: false,
      }),
      'allow',
    );
    assert.equal(
      staffAccess({
        path: '/api/owner-edit',
        hostname: 'bastropia.com',
        ownerCookie: memberToken,
        memberCookie: memberToken,
        ownerSessionFound: true,
      }),
      'deny',
    );
    assert.equal(
      staffAccess({
        path: '/owner',
        hostname: 'bastropia.com',
        memberCookie: memberToken,
        ownerSessionFound: false,
      }),
      'ignore',
    );
    assert.equal(
      staffAccess({
        path: '/api/owner-events',
        hostname: 'bastropia.com',
        ownerCookie: 'owner-token',
        memberCookie: memberToken,
        ownerSessionFound: true,
      }),
      'allow',
    );
    assert.equal(memberSessionCookie.startsWith('bastropia_member.'), true);
  } finally {
    if (previous === undefined) delete process.env.BASTROPIA_DESK_KEY;
    else process.env.BASTROPIA_DESK_KEY = previous;
  }
});

test('a member token is not an owner session', async () => {
  const token = 'member-only-token';
  const hash = await hashToken(token);
  const db: SqlDb = {
    prepare() {
      return {
        bind() {
          return this;
        },
        first: async () => null,
        all: async () => ({ results: [] }),
        run: async () => undefined,
      };
    },
  };
  assert.equal(await sessionEmail(db, hash, new Date()), null);
});

test('a report leaves the review where it was, and only approved reviews are public', () => {
  assert.equal(statusAfterReport('approved'), 'approved');
  assert.equal(statusAfterReport('pending'), 'pending');
  assert.equal(reviewIsPublic('pending'), false);
  assert.equal(reviewIsPublic('approved'), true);
  assert.equal(reviewIsPublic('declined'), false);
});

test('the member migration keeps one review per business and does not depend on the report migration', () => {
  const sql = readFileSync(new URL('../../migrations/0014_member_accounts.sql', import.meta.url), 'utf8');
  assert.match(sql, /UNIQUE \(member_id, business_id\)/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS submissions/);
  assert.equal(sql.includes('UPDATE directory_reviews'), false);
});

test('sign-in writes the new town cookie and the legacy cookie', () => {
  const cookies = townSetCookies('Cedar Creek', true);
  assert.equal(cookies.some((line) => line.startsWith('bp_town=Cedar%20Creek')), true);
  assert.equal(cookies.some((line) => line.startsWith('bastropia-city=Cedar%20Creek')), true);
  assert.equal(chosenTown('Elgin', 'Bastrop'), 'Elgin');
  assert.equal(chosenTown('', 'Smithville'), 'Smithville');
  assert.equal(chosenTown('Not A Town', 'Bastrop'), 'Bastrop');
});

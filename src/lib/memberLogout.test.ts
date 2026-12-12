import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  memberLogoutCookies,
  memberLogoutGetResponse,
  memberLogoutResponse,
  memberSignedOutPath,
} from './memberLogout.ts';

test('logout cookies expire the member session on the site root', () => {
  const https = memberLogoutCookies(true);
  assert.equal(https.length, 4);
  for (const cookie of https) {
    assert.match(cookie, /Path=\//);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    assert.match(cookie, /Max-Age=0/);
    assert.match(cookie, /Expires=Thu, 01 Jan 1970 00:00:00 GMT/);
    assert.match(cookie, /Secure/);
  }
  assert.ok(https.some((cookie) => cookie.startsWith('bastropia_member.session_token=')));
  assert.ok(https.some((cookie) => cookie.startsWith('__Secure-bastropia_member.session_token=')));
  assert.ok(https.some((cookie) => cookie.startsWith('bastropia_member.session_data=')));

  const http = memberLogoutCookies(false);
  const plain = http.find((cookie) => cookie.startsWith('bastropia_member.session_token='));
  assert.ok(plain);
  assert.doesNotMatch(plain, /Secure/);
});

test('POST logout redirects to the signed-out confirmation and clears cookies', () => {
  const sent = memberLogoutResponse(true);
  assert.equal(sent.status, 303);
  assert.equal(sent.headers.get('Location'), memberSignedOutPath);
  assert.equal(sent.headers.getSetCookie().length, 4);
});

test('GET logout redirects without clearing the session', () => {
  const sent = memberLogoutGetResponse();
  assert.equal(sent.status, 303);
  assert.equal(sent.headers.get('Location'), '/members');
  assert.deepEqual(sent.headers.getSetCookie(), []);
});

test('the member page posts logout as a full page load', () => {
  const page = readFileSync(new URL('../pages/my.astro', import.meta.url), 'utf8');
  const form = page.match(/<form\b[^>]*action="\/api\/member-logout"[^>]*>/);
  assert.ok(form, 'my page posts to /api/member-logout');
  assert.match(form[0], /method="post"/);
  assert.match(form[0], /\bdata-astro-reload\b/);
  assert.match(page, />Log out</);
  const route = readFileSync(new URL('../pages/api/member-logout.ts', import.meta.url), 'utf8');
  assert.match(route, /export const GET/);
  assert.match(route, /export const POST/);
  assert.match(route, /deleteCurrentMemberSession/);
  assert.match(route, /memberLogoutResponse/);
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { memberGoogleFallback, oauthRedirectResponse, safeOAuthLocation } from './memberGoogle.ts';

test('the Google button is a native form the view router cannot intercept', () => {
  const source = readFileSync(new URL('../pages/members.astro', import.meta.url), 'utf8');
  const form = source.match(/<form\b[^>]*action="\/api\/member-google"[^>]*>/);
  assert.ok(form, 'members page posts to /api/member-google');
  assert.match(form[0], /method="post"/);
  assert.match(form[0], /\bdata-astro-reload\b/);
  assert.doesNotMatch(source, /fetch\([\s\S]{0,80}member-google/);
});

test('GET /api/member-google is a redirect home, and POST keeps the OAuth location and cookies', () => {
  const route = readFileSync(new URL('../pages/api/member-google.ts', import.meta.url), 'utf8');
  assert.match(route, /export const GET/);
  assert.match(route, /memberGoogleFallback/);
  assert.match(route, /returnHeaders:\s*true/);
  assert.match(route, /oauthRedirectResponse/);
  assert.equal(memberGoogleFallback, '/members');

  const google = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=abc&state=xyz';
  const sent = oauthRedirectResponse(google, [
    'bastropia_member.oauth_state=sealed; Path=/; HttpOnly; SameSite=Lax',
    'bastropia_member.state=nonce; Path=/; HttpOnly',
  ]);
  assert.equal(sent.status, 303);
  assert.equal(sent.headers.get('Location'), google);
  assert.deepEqual(sent.headers.getSetCookie(), [
    'bastropia_member.oauth_state=sealed; Path=/; HttpOnly; SameSite=Lax',
    'bastropia_member.state=nonce; Path=/; HttpOnly',
  ]);

  const missing = oauthRedirectResponse('', ['bastropia_member.oauth_state=nope']);
  assert.equal(missing.status, 303);
  assert.equal(missing.headers.get('Location'), '/members?error=session');
  assert.deepEqual(missing.headers.getSetCookie(), []);
  assert.equal(safeOAuthLocation('javascript:alert(1)'), '');
  assert.equal(safeOAuthLocation('//evil.example/steal'), '');
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { memberNavState, paintMemberNav, refreshMemberNav, type MemberNavLink } from './memberNav.ts';

function link(label = 'Sign in'): MemberNavLink & { attrs: Record<string, string> } {
  const attrs: Record<string, string> = { href: '/members' };
  return {
    attrs,
    textContent: label,
    setAttribute(name, value) {
      attrs[name] = value;
    },
    removeAttribute(name) {
      delete attrs[name];
    },
  };
}

test('the nav starts signed out and only flips after a live yes', () => {
  assert.deepEqual(memberNavState(false), { href: '/members', label: 'Sign in' });
  assert.deepEqual(memberNavState(true), { href: '/my', label: 'My Bastropia' });

  const first = link();
  const second = link();
  const root = { querySelectorAll: () => [first, second] };
  paintMemberNav(root, true, '/my/onboarding');
  assert.equal(first.attrs.href, '/my');
  assert.equal(first.textContent, 'My Bastropia');
  assert.equal(first.attrs['aria-current'], 'page');
  assert.equal(second.textContent, 'My Bastropia');

  paintMemberNav(root, false, '/news');
  assert.equal(first.attrs.href, '/members');
  assert.equal(first.textContent, 'Sign in');
  assert.equal(first.attrs['aria-current'], undefined);
});

test('a failed or empty session check leaves every link on Sign in', async () => {
  const item = link('My Bastropia');
  item.attrs.href = '/my';
  const root = { querySelectorAll: () => [item] };
  const failing = async () => {
    throw new Error('offline');
  };
  await refreshMemberNav(root, failing as typeof fetch, '/');
  assert.equal(item.textContent, 'Sign in');
  assert.equal(item.attrs.href, '/members');

  const empty = async () => new Response('nope', { status: 503 });
  await refreshMemberNav(root, empty as typeof fetch, '/');
  assert.equal(item.textContent, 'Sign in');

  const yes = async () => Response.json({ signedIn: true });
  await refreshMemberNav(root, yes as typeof fetch, '/my');
  assert.equal(item.textContent, 'My Bastropia');
  assert.equal(item.attrs.href, '/my');
  assert.equal(item.attrs['aria-current'], 'page');
});

test('static header markup is the signed-out link, and the session route is not cached', () => {
  const header = readFileSync(new URL('../components/Header.astro', import.meta.url), 'utf8');
  const slim = readFileSync(new URL('../components/SlimBar.astro', import.meta.url), 'utf8');
  const route = readFileSync(new URL('../pages/api/member-session.ts', import.meta.url), 'utf8');
  assert.match(header, /data-member-nav-link[^>]*>Sign in</);
  assert.match(slim, /data-member-nav-link[^>]*>Sign in</);
  assert.doesNotMatch(header, />My Bastropia</);
  assert.doesNotMatch(slim, />My Bastropia</);
  assert.match(route, /no-store/);
  assert.match(route, /signedIn/);
});
